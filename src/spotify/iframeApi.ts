// Spotify's iFrame API: an embedded player we can load and control from the page.
// https://developer.spotify.com/documentation/embeds/references/iframe-api

export interface PlaybackUpdate {
  playingURI: string;
  isPaused: boolean;
  isBuffering: boolean;
  duration: number;
  position: number;
}

export interface EmbedController {
  loadUri(uri: string): void;
  play(): void;
  pause(): void;
  resume(): void;
  togglePlay(): void;
  destroy(): void;
  addListener(event: "ready", cb: () => void): void;
  addListener(event: "playback_update", cb: (e: { data: PlaybackUpdate }) => void): void;
}

interface IFrameAPI {
  createController(el: HTMLElement, options: { uri?: string; url?: string; width?: number | string; height?: number | string }, cb: (c: EmbedController) => void): void;
}

declare global {
  interface Window {
    onSpotifyIframeApiReady?: (api: IFrameAPI) => void;
  }
}

let loading: Promise<IFrameAPI> | null = null;

/** Loads the script once and resolves with the API. */
export function loadIframeApi(): Promise<IFrameAPI> {
  return (loading ??= new Promise<IFrameAPI>((resolve, reject) => {
    window.onSpotifyIframeApiReady = resolve;
    const s = document.createElement("script");
    s.src = "https://open.spotify.com/embed/iframe-api/v1";
    s.async = true;
    s.onerror = () => {
      loading = null;
      reject(new Error("Couldn't load the Spotify player. Check your connection."));
    };
    document.head.appendChild(s);
  }));
}

const KINDS = "playlist|album|track|artist|episode|show";

/** Turns a Spotify link (open.spotify.com/…) or URI (spotify:playlist:…) into a URI, or null. */
export function toSpotifyUri(link: string): string | null {
  const s = link.trim();
  const web = s.match(new RegExp(`open\\.spotify\\.com/(?:intl-[a-z-]+/)?(?:embed/)?(${KINDS})/([A-Za-z0-9]+)`));
  const uri = s.match(new RegExp(`^spotify:(${KINDS}):([A-Za-z0-9]+)$`));
  const m = web ?? uri;
  return m ? `spotify:${m[1]}:${m[2]}` : null;
}
