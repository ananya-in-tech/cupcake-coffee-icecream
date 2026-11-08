import { useState } from "react";
import { useStore } from "../store/store";
import { openExternal } from "../platform";
import { searchSpotify, spotifySearchPage, spotifyWebUrl, type SpotifyHit } from "../spotify/search";
import { useMusic } from "./Music";

const KIND = { track: "Song", playlist: "Playlist", album: "Album" } as const;

/** Search Spotify without signing in. Picks play in the player; Open in Spotify hands off to the Spotify app. */
export function SpotifySearch() {
  const { state } = useStore();
  const music = useMusic();
  const helper = state.settings.proxyUrl;
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SpotifyHit[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const run = async () => {
    const q = query.trim();
    if (!q) return;
    // Without the helper there's no way to search in the app, so Spotify's own search opens instead.
    if (!helper) return void openExternal(spotifySearchPage(q));
    setBusy(true);
    setProblem(null);
    try {
      setHits(await searchSpotify(q, helper));
    } catch (e) {
      setProblem(e instanceof TypeError ? "Couldn't reach the search helper. Check you're online" : (e as Error).message);
      setHits(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack" style={{ gap: 8 }}>
      <form className="row" style={{ flexWrap: "nowrap" }} role="search" onSubmit={(e) => { e.preventDefault(); void run(); }}>
        <input type="search" id="spotify-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search Spotify for a song, album or playlist" aria-label="Search Spotify" />
        <button type="submit" className="btn sm" disabled={busy || !query.trim()}>{busy ? "Searching…" : "Search"}</button>
      </form>
      {!helper && <div className="small muted">Search opens Spotify. Add the helper address in Settings to see results and play them here.</div>}
      {problem && <div className="sync-error" role="alert">{problem}</div>}
      {hits && hits.length === 0 && <div className="small muted">Nothing found.</div>}
      {hits && hits.length > 0 && (
        <div className="spotify-hits">
          {hits.map((h) => (
            <div key={h.uri} className="spotify-hit">
              {h.image ? <img src={h.image} alt="" width={40} height={40} loading="lazy" /> : <span className="spotify-hit-ph" aria-hidden="true">♪</span>}
              <button type="button" className="spotify-hit-main" onClick={() => music.playLink(h.uri, h.name)} title={`Play ${h.name}`}>
                <b>{h.name}</b>
                <span className="small muted">{KIND[h.kind]}{h.by ? ` · ${h.by}` : ""}</span>
              </button>
              <button type="button" className="btn sm" onClick={() => void openExternal(spotifyWebUrl(h.uri))}>Open in Spotify</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
