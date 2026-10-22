// Optional "Connect Spotify": lists your own playlists with the Web API.
// Uses the Authorization Code flow with PKCE, so no server or client secret is needed.
// https://developer.spotify.com/documentation/web-api/tutorials/code-pkce-flow
import { siteRoot, url } from "../paths";


const CLIENT_ID = import.meta.env.VITE_SPOTIFY_CLIENT_ID as string | undefined;
export const spotifyAccountConfigured = Boolean(CLIENT_ID);

const SCOPES = "playlist-read-private playlist-read-collaborative";
const TOKEN_KEY = "cupcake:spotify-token";
const VERIFIER_KEY = "cupcake:spotify-verifier";
const STATE_KEY = "cupcake:spotify-state";

interface Token {
  access: string;
  refresh: string;
  expires: number;
}

/** Spotify only accepts https or loopback IPs (127.0.0.1), never "localhost". It sends people back to the site root. */
const redirectUri = () => siteRoot();
export const redirectAllowed = () => window.location.protocol === "https:" || /^(127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);

const b64url = (bytes: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

const randomString = (n = 64) => b64url(crypto.getRandomValues(new Uint8Array(n))).slice(0, n);

const readToken = (): Token | null => {
  try {
    return JSON.parse(localStorage.getItem(TOKEN_KEY) || "null");
  } catch {
    return null;
  }
};
const saveToken = (t: Token | null) => {
  try {
    if (t) localStorage.setItem(TOKEN_KEY, JSON.stringify(t));
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
};

export const isConnected = () => !!readToken();

export async function connectSpotify() {
  if (!CLIENT_ID) return;
  const verifier = randomString(64);
  const state = randomString(16);
  sessionStorage.setItem(VERIFIER_KEY, verifier);
  sessionStorage.setItem(STATE_KEY, state);
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  const params = new URLSearchParams({
    response_type: "code",
    client_id: CLIENT_ID,
    scope: SCOPES,
    code_challenge_method: "S256",
    code_challenge: challenge,
    redirect_uri: redirectUri(),
    state,
  });
  window.location.assign(`https://accounts.spotify.com/authorize?${params}`);
}

export function disconnectSpotify() {
  saveToken(null);
}

async function tokenRequest(body: Record<string, string>): Promise<Token> {
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENT_ID!, ...body }),
  });
  if (!res.ok) throw new Error(`Spotify sign-in failed (${res.status}).`);
  const j = await res.json();
  const prev = readToken();
  return { access: j.access_token, refresh: j.refresh_token ?? prev?.refresh ?? "", expires: Date.now() + (j.expires_in - 60) * 1000 };
}

/**
 * Runs once at startup. If Spotify just sent you back with a code, swap it for a token
 * and return to the Focus page. Returns an error message if sign-in failed.
 */
export async function finishSpotifyRedirect(): Promise<string | null> {
  const q = new URLSearchParams(window.location.search);
  const code = q.get("code");
  const err = q.get("error");
  if (!code && !err) return null;
  const expected = sessionStorage.getItem(STATE_KEY);
  const verifier = sessionStorage.getItem(VERIFIER_KEY);
  sessionStorage.removeItem(STATE_KEY);
  sessionStorage.removeItem(VERIFIER_KEY);
  window.history.replaceState(null, "", url("focus"));
  if (err) return err === "access_denied" ? null : `Spotify said: ${err}`;
  if (!CLIENT_ID || !verifier || q.get("state") !== expected) return "Spotify sign-in expired. Try connecting again.";
  try {
    saveToken(await tokenRequest({ grant_type: "authorization_code", code: code!, redirect_uri: redirectUri(), code_verifier: verifier }));
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

async function accessToken(): Promise<string | null> {
  const t = readToken();
  if (!t) return null;
  if (Date.now() < t.expires) return t.access;
  try {
    const next = await tokenRequest({ grant_type: "refresh_token", refresh_token: t.refresh });
    saveToken(next);
    return next.access;
  } catch {
    saveToken(null);
    return null;
  }
}

async function api<T>(path: string): Promise<T> {
  const token = await accessToken();
  if (!token) throw new Error("Not connected to Spotify.");
  const res = await fetch(`https://api.spotify.com/v1${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 401) {
    saveToken(null);
    throw new Error("Your Spotify connection expired. Connect again.");
  }
  if (res.status === 403)
    throw new Error("Spotify refused access. Developer apps only work for accounts on the app's allowlist, and the app owner needs Spotify Premium.");
  if (!res.ok) throw new Error(`Spotify returned an error (${res.status}).`);
  return res.json();
}

export interface MyPlaylist {
  id: string;
  name: string;
  uri: string;
  image: string | null;
  tracks: number;
  owner: string;
}

export async function fetchMe(): Promise<{ name: string }> {
  const me = await api<{ display_name: string | null; id: string }>("/me");
  return { name: me.display_name || me.id };
}

export async function fetchMyPlaylists(): Promise<MyPlaylist[]> {
  const out: MyPlaylist[] = [];
  let path: string | null = "/me/playlists?limit=50";
  while (path && out.length < 200) {
    type Page = { items: ({ id: string; name: string; uri: string; images: { url: string }[] | null; tracks?: { total: number }; owner: { display_name: string | null } } | null)[]; next: string | null };
    const page: Page = await api<Page>(path);
    for (const p of page.items) {
      if (!p) continue;
      out.push({ id: p.id, name: p.name, uri: p.uri, image: p.images?.[p.images.length - 1]?.url ?? p.images?.[0]?.url ?? null, tracks: p.tracks?.total ?? 0, owner: p.owner.display_name ?? "" });
    }
    path = page.next ? page.next.replace("https://api.spotify.com/v1", "") : null;
  }
  return out;
}
