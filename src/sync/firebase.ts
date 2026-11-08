// Firebase is optional. Without these env vars the app runs local-only with backups.
// Values come from Firebase console → Project settings → Your apps → Web app.
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

export const firebaseConfigured = Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);

/** The SDK is loaded on first use so people who never sign in don't download it. */
async function load() {
  const [{ initializeApp }, authMod, fsMod] = await Promise.all([import("firebase/app"), import("firebase/auth"), import("firebase/firestore")]);
  const app = initializeApp(config);
  // The Android app signs in through the browser, so it skips the hidden frame Firebase loads for pop-ups.
  const { isNative } = await import("../platform");
  const auth = isNative() ? authMod.initializeAuth(app, { persistence: authMod.indexedDBLocalPersistence }) : authMod.getAuth(app);
  return { authMod, fsMod, auth, db: fsMod.getFirestore(app) };
}

export type Services = Awaited<ReturnType<typeof load>>;
let loading: Promise<Services> | null = null;
export const services = () => (loading ??= load());

/** Turns Firebase error codes into something you can act on. Returns null for errors to ignore. */
export function describeError(e: unknown): string | null {
  const code = (e as { code?: string })?.code ?? "";
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return null;
  if (code === "auth/popup-blocked") return "The browser blocked the sign-in popup. Allow popups for this site and try again.";
  if (code === "auth/unauthorized-domain")
    return `This site (${window.location.hostname}) isn't allowed to sign in yet. Add it in Firebase → Authentication → Settings → Authorized domains.`;
  if (code === "auth/operation-not-allowed") return "Google sign-in isn't turned on. Enable it in Firebase → Authentication → Sign-in method.";
  if (code === "permission-denied") return "The cloud database refused access. Check the Firestore security rules.";
  if (code === "unavailable") return "Can't reach the cloud right now. Changes are kept here and will sync when you're back online.";
  return (e as { message?: string })?.message ?? "Something went wrong with sync.";
}
