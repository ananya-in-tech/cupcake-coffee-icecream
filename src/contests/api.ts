import { useCallback, useEffect, useState } from "react";
import { nativeGet } from "../platform";
import type { Handles } from "../store/types";
import { ATCODER_CONTESTS_URL, ATCODER_HANDLE, atcoderHistoryUrl, atcoderRatings, atcoderUpcoming, type RatingPoint } from "./parse";

export type { RatingPoint };
export type Site = "Codeforces" | "LeetCode" | "AtCoder";
/** Ratings come only from the sites' own data: Codeforces' API and AtCoder's history file. LeetCode has neither. */
export const SITES: { id: "codeforces" | "atcoder"; site: Site }[] = [
  { id: "codeforces", site: "Codeforces" },
  { id: "atcoder", site: "AtCoder" },
];

export interface Upcoming {
  id: string;
  site: Site;
  name: string;
  /** Epoch ms. */
  start: number;
  minutes: number;
  url: string;
  /** Worked out from the usual schedule rather than read from the site. */
  estimated?: boolean;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const KEY = "cci:contest-data";

/** Ratings and contests are fetched copies, so they stay on this device instead of in your synced progress. */
interface Cache {
  ratings: Partial<Record<Site, { handle: string; points: RatingPoint[]; at: number }>>;
  upcoming?: { list: Upcoming[]; at: number };
}

const readCache = (): Cache => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "") as Cache;
  } catch {
    return { ratings: {} };
  }
};
const writeCache = (c: Cache) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    /* storage full: it'll be fetched again next time */
  }
};

export const cachedUpcoming = () => readCache().upcoming?.list ?? [];

export function parseCodeforcesRatings(json: { result?: { newRating: number; ratingUpdateTimeSeconds: number; contestName: string }[] }): RatingPoint[] {
  return (json.result ?? []).map((r) => ({
    date: new Date(r.ratingUpdateTimeSeconds * 1000).toISOString().slice(0, 10),
    rating: r.newRating,
    contest: r.contestName,
  }));
}

export function parseCodeforcesContests(json: { result?: { id: number; name: string; phase: string; startTimeSeconds?: number; durationSeconds: number }[] }): Upcoming[] {
  return (json.result ?? [])
    .filter((c) => c.phase === "BEFORE" && c.startTimeSeconds)
    .map((c) => ({
      id: "cf-" + c.id,
      site: "Codeforces" as const,
      name: c.name,
      start: c.startTimeSeconds! * 1000,
      minutes: Math.round(c.durationSeconds / 60),
      url: `https://codeforces.com/contests/${c.id}`,
    }));
}

/** A known biweekly contest, used to tell which Saturdays have one. */
const BIWEEKLY_ANCHOR = Date.UTC(2025, 1, 15, 14, 30);

function nextWeekday(now: number, weekday: number, hourUtc: number, minuteUtc: number) {
  const d = new Date(now);
  d.setUTCHours(hourUtc, minuteUtc, 0, 0);
  d.setUTCDate(d.getUTCDate() + ((weekday - d.getUTCDay() + 7) % 7));
  return d.getTime() <= now ? d.getTime() + WEEK : d.getTime();
}

/**
 * The regular slots for sites that can't be read without the proxy, so the calendar is still useful without one.
 * LeetCode Weekly is Sunday 02:30 UTC, Biweekly is every other Saturday 14:30 UTC, and AtCoder Beginner is usually Saturday 12:00 UTC.
 */
export function estimateUpcoming(now: number, weeks = 3): Upcoming[] {
  const out: Upcoming[] = [];
  const weekly = nextWeekday(now, 0, 2, 30);
  const saturday = nextWeekday(now, 6, 14, 30);
  const abc = nextWeekday(now, 6, 12, 0);
  for (let i = 0; i < weeks; i++) {
    out.push({ id: `lc-w-${weekly + i * WEEK}`, site: "LeetCode", name: "LeetCode Weekly Contest", start: weekly + i * WEEK, minutes: 90, url: "https://leetcode.com/contest/", estimated: true });
    const sat = saturday + i * WEEK;
    if (Math.round((sat - BIWEEKLY_ANCHOR) / WEEK) % 2 === 0) out.push({ id: `lc-b-${sat}`, site: "LeetCode", name: "LeetCode Biweekly Contest", start: sat, minutes: 90, url: "https://leetcode.com/contest/", estimated: true });
    out.push({ id: `at-${abc + i * WEEK}`, site: "AtCoder", name: "AtCoder Beginner Contest", start: abc + i * WEEK, minutes: 100, url: "https://atcoder.jp/contests/", estimated: true });
  }
  return out;
}

const proxied = async (proxy: string, path: string) => {
  const res = await fetch(proxy.replace(/\/+$/, "") + path);
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? `The helper answered ${res.status}`);
  return res.json();
};

/** AtCoder sends no CORS headers: the Android app reads it directly, and the website goes through the helper. */
async function atcoderPoints(handle: string, proxy: string): Promise<RatingPoint[]> {
  if (!ATCODER_HANDLE.test(handle)) throw new Error("That AtCoder handle doesn't look right");
  const direct = await nativeGet(atcoderHistoryUrl(handle));
  if (direct !== null) return atcoderRatings(JSON.parse(direct));
  if (!proxy) throw new Error("On the website, AtCoder needs the helper. Add its address in Settings, or use the Android app");
  return (await proxied(proxy, `/ratings?site=atcoder&handle=${encodeURIComponent(handle)}`)).points as RatingPoint[];
}

async function atcoderContests(proxy: string): Promise<Upcoming[] | null> {
  const direct = await nativeGet(ATCODER_CONTESTS_URL);
  if (direct !== null) return atcoderUpcoming(direct);
  return proxy ? ((await proxied(proxy, "/contests")).atcoder as Upcoming[]) : null;
}

export async function fetchRatings(site: Site, handle: string, proxy: string): Promise<RatingPoint[]> {
  const h = encodeURIComponent(handle.trim());
  if (site === "Codeforces") {
    const res = await fetch(`https://codeforces.com/api/user.rating?handle=${h}`);
    const json = await res.json();
    if (json.status !== "OK") throw new Error(json.comment ?? "Codeforces couldn't find that handle");
    return parseCodeforcesRatings(json);
  }
  if (site === "AtCoder") return atcoderPoints(handle.trim(), proxy);
  throw new Error(`${site} has no official API for ratings. Log its contests by hand`);
}

export async function fetchUpcoming(proxy: string, now = Date.now()): Promise<Upcoming[]> {
  const estimates = estimateUpcoming(now);
  const [cf, at] = await Promise.allSettled([
    fetch("https://codeforces.com/api/contest.list?gym=false").then((r) => r.json()).then(parseCodeforcesContests),
    atcoderContests(proxy),
  ]);
  const real = at.status === "fulfilled" ? at.value : null;
  const merged = [
    ...(cf.status === "fulfilled" ? cf.value : []),
    // LeetCode publishes no schedule, so it always shows its usual slots.
    ...estimates.filter((e) => e.site === "LeetCode"),
    // AtCoder's real listing replaces the estimate whenever it can be read.
    ...(real ?? estimates.filter((e) => e.site === "AtCoder")),
  ];
  return merged.filter((c) => c.start > now).sort((a, b) => a.start - b.start);
}

/** Ratings for every handle you've set, and the contest calendar, refreshed at most every few hours. */
export function useContestData(handles: Handles, proxy: string) {
  const [cache, setCache] = useState<Cache>(readCache);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Site, string>>>({});

  const refresh = useCallback(
    async (force: boolean) => {
      const now = Date.now();
      const next = readCache();
      next.ratings ??= {};
      const fresh = (at?: number) => !force && !!at && now - at < 6 * HOUR;
      setLoading(true);
      const problems: Partial<Record<Site, string>> = {};
      await Promise.all(
        SITES.map(async ({ id, site }) => {
          const handle = handles[id].trim();
          const old = next.ratings[site];
          if (!handle || (old?.handle === handle && fresh(old.at))) return;
          try {
            next.ratings[site] = { handle, points: await fetchRatings(site, handle, proxy), at: now };
          } catch (e) {
            problems[site] = e instanceof TypeError ? "Couldn't reach the site. Check you're online" : (e as Error).message;
          }
        })
      );
      if (!fresh(next.upcoming?.at) && navigator.onLine) {
        next.upcoming = { list: await fetchUpcoming(proxy, now).catch(() => estimateUpcoming(now)), at: now };
      }
      writeCache(next);
      setCache(next);
      setErrors(problems);
      setLoading(false);
    },
    [handles, proxy]
  );

  useEffect(() => {
    void refresh(false);
  }, [refresh]);

  const now = Date.now();
  const upcoming = (cache.upcoming?.list ?? estimateUpcoming(now)).filter((c) => c.start > now);
  return { ratings: cache.ratings ?? {}, upcoming, loading, errors, refresh: () => refresh(true) };
}
