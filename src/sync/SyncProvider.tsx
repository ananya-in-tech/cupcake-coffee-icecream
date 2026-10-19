import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { hasData, normalize, useStore } from "../store/store";
import type { State } from "../store/types";
import { describeError, firebaseConfigured, services } from "./firebase";
import { mergeStates } from "./merge";

export type SyncStatus = "unavailable" | "signed-out" | "connecting" | "synced" | "saving" | "error";

export interface SyncInfo {
  status: SyncStatus;
  user: { name: string; email: string; photo: string | null } | null;
  lastSynced: number | null;
  error: string | null;
  signIn: () => Promise<boolean>;
  signOut: () => Promise<void>;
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

  const signIn = useCallback(async () => {
    if (!firebaseConfigured) return false;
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

  return <Ctx.Provider value={{ status, user, lastSynced, error, signIn, signOut }}>{children}</Ctx.Provider>;
}
