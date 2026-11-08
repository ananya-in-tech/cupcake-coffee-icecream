/**
 * Google sign-in for the Android app, done in the browser.
 *
 * The app opens Google's sign-in page in a browser tab. Google sends you to app-login.html on the website, which hands
 * the result back to the app through the app's own link (cciprep://auth). The app then signs in to Firebase with it.
 * Only pure helpers live here, so they can be tested without a browser.
 */

export const APP_SCHEME = "cciprep";

/** Builds Google's sign-in address. `nonceHash` ties the answer to this one attempt. */
export function googleSignInUrl(o: { clientId: string; redirectUri: string; state: string; nonceHash: string; loginHint?: string }) {
  const p = new URLSearchParams({
    client_id: o.clientId,
    redirect_uri: o.redirectUri,
    response_type: "id_token",
    scope: "openid email profile",
    state: o.state,
    nonce: o.nonceHash,
    prompt: "select_account",
  });
  if (o.loginHint) p.set("login_hint", o.loginHint);
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

export type SignInResult = { ok: true; idToken: string } | { ok: false; error: string };

/** Reads the app link the website sends back, checking it answers the attempt this app started. */
export function readReturnLink(link: string, expectedState: string | null): SignInResult | null {
  if (!link.startsWith(`${APP_SCHEME}://auth`)) return null;
  const q = new URLSearchParams(link.slice(link.indexOf("?") + 1));
  if (!expectedState || q.get("state") !== expectedState) return { ok: false, error: "That sign-in didn't come from this app. Try again." };
  const error = q.get("error");
  if (error) return { ok: false, error: error === "access_denied" ? "Sign-in was cancelled." : `Google said: ${error}` };
  const idToken = q.get("id_token");
  return idToken ? { ok: true, idToken } : { ok: false, error: "Google didn't send a sign-in token." };
}

export const randomString = (bytes = 24) => {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
};

export async function sha256Hex(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}
