// A small read-only helper for the website. It does two things browsers can't do on their own:
// read AtCoder (which sends no CORS headers) and search Spotify without anyone signing in.
// It only calls the fixed addresses below. The Android app reads AtCoder itself and only uses this for Spotify search.
// Runs free on Cloudflare Workers.
import { ATCODER_CONTESTS_URL, ATCODER_HANDLE, atcoderHistoryUrl, atcoderRatings, atcoderUpcoming, spotifyHits } from "../../src/contests/parse.ts";

const CACHE_SECONDS = 3600;
const USER_AGENT = "cupcake-coffee-icecream-helper";

async function get(url) {
  const res = await fetch(url, {
  headers: {
    "user-agent": "Mozilla/5.0",
    accept: "application/json,text/plain,*/*",
    "accept-language": "en-US,en;q=0.9",
    referer: "https://atcoder.jp/",
    },
  });
  if (!res.ok) throw new Error(`The site answered ${res.status}`);
  return res;
}

/** A Spotify app token for searching. No user is involved, and the secret never leaves the Worker. */
let token = { value: "", expires: 0 };
async function spotifyToken(env) {
  if (token.value && Date.now() < token.expires) return token.value;
  if (!env.SPOTIFY_CLIENT_ID || !env.SPOTIFY_CLIENT_SECRET) throw new Error("Spotify search isn't set up on this helper");
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", authorization: "Basic " + btoa(`${env.SPOTIFY_CLIENT_ID}:${env.SPOTIFY_CLIENT_SECRET}`) },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) throw new Error(`Spotify refused the helper's sign-in (${res.status})`);
  const j = await res.json();
  token = { value: j.access_token, expires: Date.now() + (j.expires_in - 60) * 1000 };
  return token.value;
}

async function spotifySearch(q, env) {
  const query = q.trim().slice(0, 100);
  if (!query) return { status: 400, body: { error: "Type something to search for" } };
  // Development-mode apps get at most 10 results per type.
  const url = `https://api.spotify.com/v1/search?type=track,playlist,album&limit=10&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { authorization: `Bearer ${await spotifyToken(env)}` } });
  if (res.status === 429) return { status: 429, body: { error: "Spotify's limit for searches was reached. Try again later" } };
  if (!res.ok) throw new Error(`Spotify answered ${res.status}`);
  return { body: { hits: spotifyHits(await res.json()) } };
}

async function route(url, env) {
  if (url.pathname === "/ratings" && url.searchParams.get("site") === "atcoder") {
    const handle = url.searchParams.get("handle") ?? "";
    if (!ATCODER_HANDLE.test(handle)) return { status: 400, body: { error: "That AtCoder handle doesn't look right" } };
    return { body: { points: atcoderRatings(await (await get(atcoderHistoryUrl(handle))).json()) } };
  }
  if (url.pathname === "/contests") return { body: { atcoder: atcoderUpcoming(await (await get(ATCODER_CONTESTS_URL)).text()) } };
  if (url.pathname === "/spotify/search") return spotifySearch(url.searchParams.get("q") ?? "", env);
  return { status: 404, body: { error: "Not found" } };
}

function corsHeaders(request, env) {
  const origin = request.headers.get("origin") ?? "";
  const allowed = (env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim());
  return allowed.includes(origin) ? { "access-control-allow-origin": origin, vary: "origin" } : { vary: "origin" };
}

export default {
  async fetch(request, env, ctx) {
    const cors = corsHeaders(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors, "access-control-allow-methods": "GET" } });
    if (request.method !== "GET") return new Response("Method not allowed", { status: 405, headers: cors });
    // Only the listed sites may use this helper.
    if (!cors["access-control-allow-origin"]) return new Response(JSON.stringify({ error: "Not allowed" }), { status: 403, headers: { "content-type": "application/json", ...cors } });

    const cache = caches.default;
    const key = new Request(request.url);
    const hit = await cache.match(key);
    if (hit) return new Response(hit.body, { headers: { ...Object.fromEntries(hit.headers), ...cors } });

    let result;
    try {
      result = await route(new URL(request.url), env);
    } catch (e) {
      result = { status: 502, body: { error: e.message } };
    }
    const status = result.status ?? 200;
    const body = JSON.stringify(result.body);
    const headers = { "content-type": "application/json", "cache-control": `public, max-age=${CACHE_SECONDS}` };
    if (status === 200) ctx.waitUntil(cache.put(key, new Response(body, { headers })));
    return new Response(body, { status, headers: { ...headers, ...cors } });
  },
};
