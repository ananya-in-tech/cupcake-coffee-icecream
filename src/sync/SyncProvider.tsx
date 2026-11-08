import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { hasData, normalize, useStore } from "../store/store";
import type { State } from "../store/types";
import { describeError, firebaseConfigured, services } from "./firebase";
import { mergeStates } from "./merge";
import { eraseCloudNotes, syncNotes } from "./notesSync";
import { isNative } from "../platform";
import { listenForSignIn, startNativeSignIn } from "./nativeAuth";

export type SyncStatus = "unavailable" | "signed-out" | "connecting" | "synced" | "saving" | "error";

export interface SyncInfo {
  status: SyncStatus;
  user: { name: string; email: string; photo: string | null } | null;
  lastSynced: number | null;
  error: string | null;
  signIn: () => Promise<boolean>;
  signOut: () => Promise<void>;
  /** Sends and fetches everything now. Resolves to a message saying what happened. */
  syncNow: () => Promise<string>;
  syncing: boolean;
  /** When notes last synced on this device. */
  notesSynced: number | null;
  eraseCloud: () => Promise<void>;
}

const Ctx = createContext<SyncInfo | null>(null);
export const useSync = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSync must be used inside SyncProvider");
  return v;
};

/** Identifies this browser so it can ignore its own writes when they echo back from the cloud. */
const DEVICE = (() => {
  try {
    const k = "prep-ledger:device";
    let id = localStorage.getItem(k);
    if (!id) localStorage.setItem(k, (id = Math.random().toString(36).slice(2, 10)));
    return id;
  } catch {
    return Math.random().toString(36).slice(2, 10);
  }
})();

const SAVE_DELAY = 1500;
const LAST_SYNC_KEY = "cci:last-sync";
const SYNC_EVERY = 24 * 3_600_000;
const SYNC_CHECK = 3_600_000;

const readLastSync = () => Number(localStorage.getItem(LAST_SYNC_KEY)) || null;

/**
 * Keeps your progress in Firestore at users/{uid} while you're signed in.
 * Local storage stays the working copy, so the app still works offline and backups still work.
 */
export function SyncProvider({ children }: { children: ReactNode }) {
  const { state, dispatch } = useStore();
  const [uid, setUid] = useState<string | null>(null);
  const [user, setUser] = useState<SyncInfo["user"]>(null);
  const [status, setStatus] = useState<SyncStatus>(firebaseConfigured ? "connecting" : "unavailable");
  const [error, setError] = useState<string | null>(null);
  const [lastSynced, setLastSynced] = useState<number | null>(null);
  const [ready, setReady] = useState(false); // first reconcile for this account is done
  const [syncing, setSyncing] = useState(false);
  const [notesSynced, setNotesSynced] = useState<number | null>(readLastSync);
  const cloudJson = useRef<string | null>(null); // the JSON the cloud currently holds, as far as we know
  const stateRef = useRef(state);
  stateRef.current = state;

  const fail = useCallback((e: unknown) => {
    const msg = describeError(e);
    if (msg) {
      setError(msg);
      setStatus("error");
    }
  }, []);

  // Follow the signed-in account.
  useEffect(() => {
    if (!firebaseConfigured) return;
    let unsub: (() => void) | undefined;
    services()
      .then(({ authMod, auth }) => {
        unsub = authMod.onAuthStateChanged(auth, (u) => {
          setReady(false);
          cloudJson.current = null;
          if (!u) {
            setUid(null);
            setUser(null);
            setStatus("signed-out");
            return;
          }
          setUid(u.uid);
          setUser({ name: u.displayName ?? "", email: u.email ?? "", photo: u.photoURL });
        });
      })
      .catch(fail);
    return () => unsub?.();
  }, [fail]);

  // On sign-in: merge cloud and local once, then listen for changes made on other devices.
  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    let unsub: (() => void) | undefined;
    (async () => {
      setStatus("connecting");
      setError(null);
      const { fsMod, db } = await services();
      const ref = fsMod.doc(db, "users", uid);
      const snap = await fsMod.getDoc(ref);
      if (cancelled) return;
      const local = stateRef.current;
      const cloud = snap.exists() ? normalize(JSON.parse(String(snap.data().json))) : null;
      let next: State = cloud ? (hasData(local) ? mergeStates(cloud, local) : cloud) : local;
      next = { ...next, settings: { ...next.settings, onboarded: true } };
      const json = JSON.stringify(next);
      if (json !== JSON.stringify(local)) dispatch({ type: "replace", state: next });
      if (!snap.exists() || snap.data().json !== json) await fsMod.setDoc(ref, { json, updatedAt: Date.now(), device: DEVICE });
      if (cancelled) return;
      cloudJson.current = json;
      setLastSynced(Date.now());
      setStatus("synced");
      setReady(true);

      unsub = fsMod.onSnapshot(
        ref,
        (s) => {
          if (!s.exists() || s.metadata.hasPendingWrites) return;
          const d = s.data();
          if (d.device === DEVICE || d.json === cloudJson.current) return;
          const remote = normalize(JSON.parse(String(d.json)));
          cloudJson.current = JSON.stringify(remote);
          dispatch({ type: "replace", state: remote });
          setLastSynced(Date.now());
          setStatus("synced");
        },
        fail
      );
    })().catch(fail);
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [uid, dispatch, fail]);

  // Push local changes, batched so typing doesn't write on every key.
  useEffect(() => {
    if (!uid || !ready) return;
    const json = JSON.stringify(state);
    if (json === cloudJson.current) return;
    setStatus("saving");
    const t = window.setTimeout(async () => {
      try {
        const { fsMod, db } = await services();
        await fsMod.setDoc(fsMod.doc(db, "users", uid), { json, updatedAt: Date.now(), device: DEVICE });
        cloudJson.current = json;
        setLastSynced(Date.now());
        setError(null);
        setStatus("synced");
      } catch (e) {
        fail(e);
      }
    }, SAVE_DELAY);
    return () => window.clearTimeout(t);
  }, [state, uid, ready, fail]);

  const syncNow = useCallback(async () => {
    if (!uid) return firebaseConfigured ? "Sign in to sync across devices" : "Sync isn't set up for this copy of the app";
    if (!navigator.onLine) return "You're offline. Everything is saved here and will sync when you're back";
    setSyncing(true);
    try {
      const { fsMod, db } = await services();
      const json = JSON.stringify(stateRef.current);
      if (json !== cloudJson.current) {
        await fsMod.setDoc(fsMod.doc(db, "users", uid), { json, updatedAt: Date.now(), device: DEVICE });
        cloudJson.current = json;
      }
      const r = await syncNotes(uid);
      const now = Date.now();
      localStorage.setItem(LAST_SYNC_KEY, String(now));
      setNotesSynced(now);
      setLastSynced(now);
      setError(null);
      setStatus("synced");
      if (r.skipped) return `Synced, but ${r.skipped} note${r.skipped === 1 ? " is" : "s are"} too large for the cloud and stayed on this device`;
      return r.pushed + r.pulled ? `Synced: ${r.pushed} sent, ${r.pulled} received` : "Everything is up to date";
    } catch (e) {
      fail(e);
      return describeError(e) ?? "Sync didn't finish";
    } finally {
      setSyncing(false);
    }
  }, [uid, fail]);

  // Sync when the app opens, when the connection comes back, and every 24 hours after that.
  useEffect(() => {
    if (!uid || !ready) return;
    void syncNow();
    const due = () => {
      if (Date.now() - (readLastSync() ?? 0) >= SYNC_EVERY) void syncNow();
    };
    const back = () => void syncNow();
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type === "cci-sync") void syncNow();
    };
    const t = window.setInterval(due, SYNC_CHECK);
    window.addEventListener("online", back);
    navigator.serviceWorker?.addEventListener("message", onMessage);
    return () => {
      window.clearInterval(t);
      window.removeEventListener("online", back);
      navigator.serviceWorker?.removeEventListener("message", onMessage);
    };
  }, [uid, ready, syncNow]);

  const eraseCloud = useCallback(async () => {
    if (uid) await eraseCloudNotes(uid);
  }, [uid]);

  // The Android app: sign-in finishes when the browser hands the result back.
  useEffect(() => {
    void listenForSignIn((message) => {
      setError(message);
      setStatus("error");
    });
  }, []);

  // The Android app syncs whenever you come back to it.
  useEffect(() => {
    if (!isNative() || !uid || !ready) return;
    let remove: (() => void) | undefined;
    void import("@capacitor/app").then(({ App }) =>
      App.addListener("resume", () => void syncNow()).then((h) => {
        remove = () => void h.remove();
      })
    );
    return () => remove?.();
  }, [uid, ready, syncNow]);

  const signIn = useCallback(async () => {
    if (!firebaseConfigured) return false;
    if (isNative()) {
      try {
        await startNativeSignIn();
      } catch (e) {
        setError((e as Error).message);
        setStatus("error");
      }
      // Finishes later, when the browser returns to the app.
      return false;
    }
    try {
      const { authMod, auth } = await services();
      await authMod.signInWithPopup(auth, new authMod.GoogleAuthProvider());
      return true;
    } catch (e) {
      fail(e);
      return false;
    }
  }, [fail]);

  const signOut = useCallback(async () => {
    const { authMod, auth } = await services();
    await authMod.signOut(auth);
  }, []);

  return <Ctx.Provider value={{ status, user, lastSynced, error, signIn, signOut, syncNow, syncing, notesSynced, eraseCloud }}>{children}</Ctx.Provider>;
}
