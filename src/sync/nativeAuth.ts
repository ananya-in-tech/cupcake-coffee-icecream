import { isNative } from "../platform";
import { services } from "./firebase";
import { googleSignInUrl, randomString, readReturnLink, sha256Hex } from "./googleLink";

const CLIENT_ID = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID as string | undefined;
/** The page on the website that hands the result back to the app. Google only sends you to addresses listed for the client. */
const RETURN_PAGE = (import.meta.env.VITE_APP_LOGIN_URL as string | undefined) || "https://ananya-in-tech.github.io/cupcake-coffee-icecream/app-login.html";
const PENDING = "cci:pending-sign-in";

export const nativeSignInConfigured = () => Boolean(CLIENT_ID);

/** Opens Google's sign-in in a browser tab. The result arrives later through the app link. */
export async function startNativeSignIn() {
  if (!CLIENT_ID) throw new Error("Add VITE_GOOGLE_WEB_CLIENT_ID to .env.local and rebuild the app (see the README).");
  const state = randomString();
  const nonce = randomString();
  sessionStorage.setItem(PENDING, JSON.stringify({ state, nonce }));
  const { Browser } = await import("@capacitor/browser");
  await Browser.open({ url: googleSignInUrl({ clientId: CLIENT_ID, redirectUri: RETURN_PAGE, state, nonceHash: await sha256Hex(nonce) }) });
}

/**
 * Listens for the app link that brings the sign-in back, and finishes signing in to Firebase.
 * `onError` gets a message to show when something goes wrong.
 */
export async function listenForSignIn(onError: (message: string) => void) {
  if (!isNative()) return;
  const [{ App }, { Browser }] = await Promise.all([import("@capacitor/app"), import("@capacitor/browser")]);
  await App.addListener("appUrlOpen", async ({ url }) => {
    const pending = JSON.parse(sessionStorage.getItem(PENDING) ?? "null") as { state: string; nonce: string } | null;
    const result = readReturnLink(url, pending?.state ?? null);
    if (!result) return;
    sessionStorage.removeItem(PENDING);
    void Browser.close().catch(() => {});
    if (!result.ok) return onError(result.error);
    try {
      const { authMod, auth } = await services();
      const credential = new authMod.OAuthProvider("google.com").credential({ idToken: result.idToken, rawNonce: pending!.nonce });
      await authMod.signInWithCredential(auth, credential);
    } catch (e) {
      onError((e as Error).message || "Signing in didn't finish.");
    }
  });
}
