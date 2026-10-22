import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useStore } from "../store/store";
import { loadIframeApi, toSpotifyUri, type EmbedController } from "../spotify/iframeApi";
import { url } from "../paths";

export const FOCUS_PLAYLISTS = [
  { name: "Deep Focus", url: "https://open.spotify.com/playlist/37i9dQZF1DWZeKCadgRdKQ" },
  { name: "lofi beats", url: "https://open.spotify.com/playlist/37i9dQZF1DWWQRwui0ExPn" },
  { name: "Peaceful Piano", url: "https://open.spotify.com/playlist/37i9dQZF1DX4sWSpwq3LiO" },
  { name: "Brain Food", url: "https://open.spotify.com/playlist/37i9dQZF1DWXLeA8Omikj7" },
];

export const EMBED_HEIGHT = 352;
const DOCK_HEIGHT = 152;

interface MusicCtx {
  /** The Focus page's placeholder; the player sits on top of it while it exists. */
  setSlot: (el: HTMLElement | null) => void;
  playing: boolean;
  docked: boolean;
  error: string | null;
  /** Load a link and start playing it. */
  playLink: (link: string, name?: string) => void;
  /** Recreate the player, e.g. after logging in to Spotify in another tab. */
  reload: () => void;
}
const Ctx = createContext<MusicCtx | null>(null);
export const useMusic = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useMusic must be used inside MusicProvider");
  return v;
};

/**
 * One Spotify player for the whole app. On the Focus page it is laid over the "Focus music"
 * section, so it looks embedded there. If you leave the page while music plays, it shrinks
 * to a small player in the corner instead of stopping. The iframe is never moved in the DOM,
 * because moving an iframe reloads it and cuts the music.
 */
export function MusicProvider({ children }: { children: ReactNode }) {
  const { state, dispatch } = useStore();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [alive, setAlive] = useState(false); // the player has been created this visit
  const [playing, setPlaying] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [wantDock, setWantDock] = useState(false); // a focus session started away from the Focus page
  const [error, setError] = useState<string | null>(null);
  const [generation, setGeneration] = useState(0);
  const controller = useRef<EmbedController | null>(null);
  const pendingPlay = useRef(false);
  const uri = toSpotifyUri(state.settings.spotifyUrl) ?? toSpotifyUri(FOCUS_PLAYLISTS[0].url)!;
  const uriRef = useRef(uri);
  uriRef.current = uri;

  // The player comes alive the first time the Focus page shows it.
  useEffect(() => {
    if (slot) setAlive(true);
  }, [slot]);

  // Starting a focus session elsewhere brings the player up in the corner, ready to play.
  const lastStart = useRef(state.timer?.startedAt ?? null);
  useEffect(() => {
    const started = state.timer?.startedAt ?? null;
    if (started && started !== lastStart.current && state.settings.musicWithTimer) {
      setAlive(true);
      setDismissed(false);
      setWantDock(true);
    }
    lastStart.current = started;
  }, [state.timer?.startedAt, state.settings.musicWithTimer]);

  const playLink = useCallback(
    (link: string, name?: string) => {
      const next = toSpotifyUri(link);
      if (!next) return;
      dispatch({ type: "settings", patch: { spotifyUrl: link.trim(), spotifyName: name ?? "" } });
      setAlive(true);
      setDismissed(false);
      const c = controller.current;
      if (c) {
        pendingPlay.current = true;
        c.loadUri(next);
      }
    },
    [dispatch]
  );

  const reload = useCallback(() => {
    controller.current?.destroy();
    controller.current = null;
    setPlaying(false);
    setGeneration((g) => g + 1);
  }, []);

  const docked = alive && !slot && !dismissed && (playing || wantDock);
  useEffect(() => {
    if (slot || playing) setWantDock(false);
  }, [slot, playing]);

  const ctx: MusicCtx = { setSlot, playing, docked, error, playLink, reload };
  return (
    <Ctx.Provider value={ctx}>
      {children}
      {alive && (
        <MusicHost
          key={generation}
          slot={slot}
          docked={docked}
          uri={uriRef}
          title={state.settings.spotifyName || FOCUS_PLAYLISTS.find((p) => toSpotifyUri(p.url) === uri)?.name || "Focus music"}
          onController={(c) => {
            controller.current = c;
            setError(null);
            c.addListener("ready", () => {
              if (pendingPlay.current) {
                pendingPlay.current = false;
                c.play();
              }
            });
            c.addListener("playback_update", (e) => setPlaying(!e.data.isPaused));
          }}
          onError={setError}
          onClose={() => {
            controller.current?.pause();
            setDismissed(true);
            setWantDock(false);
          }}
        />
      )}
    </Ctx.Provider>
  );
}

function MusicHost({
  slot,
  docked,
  uri,
  title,
  onController,
  onError,
  onClose,
}: {
  slot: HTMLElement | null;
  docked: boolean;
  uri: React.MutableRefObject<string>;
  title: string;
  onController: (c: EmbedController) => void;
  onError: (msg: string) => void;
  onClose: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const target = useRef<HTMLDivElement>(null);

  // Create the embed once per mount.
  useEffect(() => {
    let cancelled = false;
    loadIframeApi()
      .then((api) => {
        if (cancelled || !target.current) return;
        api.createController(target.current, { uri: uri.current, width: "100%", height: EMBED_HEIGHT }, (c) => {
          if (cancelled) c.destroy();
          else onController(c);
        });
      })
      .catch((e: Error) => onError(e.message));
    return () => {
      cancelled = true;
    };
    // Created once per mount; later playlist changes go through controller.loadUri.
  }, []);

  // Keep the player over the Focus page's slot. It is absolutely positioned in the page,
  // so it scrolls with the content; we only follow layout changes above it.
  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return;
    if (!slot) return;
    let raf = 0;
    let last = "";
    const follow = () => {
      const r = slot.getBoundingClientRect();
      const key = `${r.left + window.scrollX}|${r.top + window.scrollY}|${r.width}|${r.height}`;
      if (key !== last) {
        last = key;
        el.style.left = `${r.left + window.scrollX}px`;
        el.style.top = `${r.top + window.scrollY}px`;
        el.style.width = `${r.width}px`;
        el.style.height = `${r.height}px`;
      }
      raf = requestAnimationFrame(follow);
    };
    follow();
    return () => {
      cancelAnimationFrame(raf);
      el.style.left = el.style.top = el.style.width = el.style.height = "";
    };
  }, [slot]);

  const mode = slot ? "embedded" : docked ? "docked" : "hidden";
  return createPortal(
    <div ref={host} className={`music-host ${mode}`} aria-hidden={mode === "hidden"}>
      {mode === "docked" && (
        <div className="music-head">
          <span className="music-eq" aria-hidden="true"><i /><i /><i /></span>
          <span className="music-title">{title}</span>
          <span className="spacer" />
          <a className="icon-btn" href={url("focus")} title="Open in Focus" aria-label="Open in Focus">♫</a>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Pause and close the player" title="Pause and close">×</button>
        </div>
      )}
      <div className="music-frame" style={{ height: mode === "docked" ? DOCK_HEIGHT : "100%" }}>
        <div ref={target} />
      </div>
    </div>,
    document.body
  );
}
