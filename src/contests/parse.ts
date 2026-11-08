// Turns AtCoder's own pages into the shapes the app expects. Shared by the app and the proxy in worker/.
// AtCoder has no published API: these read its public rating-history file and its contests page.

export interface RatingPoint {
  date: string;
  rating: number;
  contest: string;
}

export interface ParsedContest {
  id: string;
  site: "AtCoder";
  name: string;
  start: number;
  minutes: number;
  url: string;
}

interface AtcoderHistoryRow {
  IsRated: boolean;
  NewRating: number;
  EndTime: string;
  ContestName: string;
}

/** AtCoder's history file: only rated contests count. */
export function atcoderRatings(json: unknown): RatingPoint[] {
  return (Array.isArray(json) ? (json as AtcoderHistoryRow[]) : [])
    .filter((r) => r.IsRated)
    .map((r) => ({ date: r.EndTime.slice(0, 10), rating: r.NewRating, contest: r.ContestName }));
}

/** Upcoming contests from the table on AtCoder's contests page. */
export function atcoderUpcoming(html: string): ParsedContest[] {
  const at = html.indexOf('id="contest-table-upcoming"');
  if (at < 0) return [];
  const end = html.indexOf("</table>", at);
  const table = html.slice(at, end < 0 ? undefined : end);
  const out: ParsedContest[] = [];
  const row = /<time[^>]*>([^<]+)<\/time>[\s\S]*?<a href="\/contests\/([^"]+)">([^<]+)<\/a>[\s\S]*?<td[^>]*>\s*(\d+):(\d+)\s*<\/td>/g;
  for (let m = row.exec(table); m; m = row.exec(table)) {
    const start = Date.parse(m[1].trim().replace(" ", "T").replace(/([+-]\d{2})(\d{2})$/, "$1:$2"));
    if (Number.isNaN(start)) continue;
    out.push({ id: "at-" + m[2], site: "AtCoder", name: m[3].trim(), start, minutes: Number(m[4]) * 60 + Number(m[5]), url: `https://atcoder.jp/contests/${m[2]}` });
  }
  return out;
}

export const ATCODER_HANDLE = /^[A-Za-z0-9_]{3,16}$/;
export const atcoderHistoryUrl = (handle: string) => `https://atcoder.jp/users/${encodeURIComponent(handle)}/history/json`;
export const ATCODER_CONTESTS_URL = "https://atcoder.jp/contests/?lang=en";

export interface SpotifyHit {
  uri: string;
  name: string;
  by: string;
  kind: "track" | "album" | "playlist";
  image?: string;
}

interface SpotifyImage {
  url: string;
  width?: number | null;
}
interface SpotifyItem {
  uri: string;
  name: string;
  artists?: { name: string }[];
  owner?: { display_name?: string };
  images?: SpotifyImage[];
  album?: { images?: SpotifyImage[] };
}

/** Spotify's search answer, flattened. Playlists that Spotify returns as null are skipped. */
export function spotifyHits(json: unknown): SpotifyHit[] {
  const j = (json ?? {}) as Record<string, { items?: (SpotifyItem | null)[] } | undefined>;
  const small = (imgs?: SpotifyImage[]) => (imgs?.length ? [...imgs].sort((a, b) => (a.width ?? 0) - (b.width ?? 0))[0].url : undefined);
  const take = (kind: SpotifyHit["kind"]) =>
    (j[kind + "s"]?.items ?? []).flatMap((i) =>
      i?.uri
        ? [{ uri: i.uri, name: i.name, kind, by: kind === "playlist" ? i.owner?.display_name ?? "" : (i.artists ?? []).map((a) => a.name).join(", "), image: small(i.images ?? i.album?.images) }]
        : []
    );
  return [...take("track"), ...take("playlist"), ...take("album")];
}
