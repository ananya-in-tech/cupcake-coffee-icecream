import type { SpotifyHit } from "../contests/parse";

export type { SpotifyHit };

/**
 * Searches Spotify without signing in, through the helper in worker/ (it holds the Spotify app secret).
 * Without a helper, there's nothing to search with, and the caller offers Spotify's own search instead.
 */
export async function searchSpotify(query: string, helper: string): Promise<SpotifyHit[]> {
  const res = await fetch(`${helper.replace(/\/+$/, "")}/spotify/search?q=${encodeURIComponent(query.trim())}`);
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error ?? `Search answered ${res.status}`);
  return (json?.hits ?? []) as SpotifyHit[];
}

/** Spotify's own search page, which opens the Spotify app on a phone that has it. */
export const spotifySearchPage = (query: string) => `https://open.spotify.com/search/${encodeURIComponent(query.trim())}`;

/** The web address for a Spotify URI such as spotify:track:abc. */
export const spotifyWebUrl = (uri: string) => {
  const [, kind, id] = uri.split(":");
  return `https://open.spotify.com/${kind}/${id}`;
};
