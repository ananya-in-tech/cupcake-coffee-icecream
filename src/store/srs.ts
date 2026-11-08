import { addDays, diffDays } from "./dates";
import type { Confidence, Grade, Review } from "./types";

/** Longest gap between reviews. */
export const MAX_INTERVAL = 365;
const MIN_EASE = 1.3;
const START_EASE = 2.5;

/** Days to the first revision by how the solve went, and the ease it starts from. */
const FIRST_GAP: Record<Confidence, number> = { 1: 2, 2: 7, 3: 21 };
const FIRST_EASE: Record<Confidence, number> = { 1: 2.2, 2: 2.5, 3: 2.7 };

const QUALITY: Record<Exclude<Grade, "again">, number> = { hard: 3, good: 4, easy: 5 };

export function firstReview(from: string, conf: Confidence): Review {
  const interval = FIRST_GAP[conf];
  return { conf, stage: 0, reps: 1, ease: FIRST_EASE[conf], interval, next: addDays(from, interval) };
}

/** The SM-2 result for one rating, without dates. */
export function nextInterval(r: Pick<Review, "ease" | "interval" | "reps" | "stage" | "conf">, grade: Grade) {
  const ease = r.ease ?? START_EASE;
  const reps = r.reps ?? (r.stage ?? 0) + 1;
  const prev = r.interval ?? FIRST_GAP[r.conf ?? 2];
  if (grade === "again") return { ease: Math.max(MIN_EASE, Math.round((ease - 0.2) * 100) / 100), interval: 1, reps: 0 };
  const q = QUALITY[grade];
  const newEase = Math.max(MIN_EASE, ease + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  let interval: number;
  if (grade === "hard") interval = Math.max(1, Math.round(prev * 1.2));
  else if (reps === 0) interval = grade === "easy" ? 4 : 1;
  else {
    interval = Math.max(6, Math.round(prev * newEase));
    if (grade === "easy") interval = Math.round(interval * 1.3);
  }
  return { ease: Math.round(newEase * 100) / 100, interval: Math.min(MAX_INTERVAL, interval), reps: reps + 1 };
}

/** Applies a rating given on `on`, which sets the next due date. */
export function gradeReview<T extends Review>(r: T, grade: Grade, on: string): T {
  const n = nextInterval(r, grade);
  return {
    ...r,
    ...n,
    next: addDays(on, n.interval),
    stage: (r.stage ?? 0) + 1,
    reviews: [...(r.reviews ?? []), on],
    lapses: (r.lapses ?? 0) + (grade === "again" ? 1 : 0),
  };
}

/** The gap each rating would give, for the labels on the buttons. */
export const previewIntervals = (r: Review) =>
  Object.fromEntries((["again", "hard", "good", "easy"] as Grade[]).map((g) => [g, nextInterval(r, g).interval])) as Record<Grade, number>;

/**
 * Estimated chance you still remember something, from 0 to 1. The schedule aims for 90% on the due date,
 * so memory is modelled as 0.9 raised to (days since the last review ÷ the interval).
 */
export function retention(r: Review, lastSeen: string | undefined, on: string): number {
  if (r.next === null) return 1;
  const interval = r.interval ?? FIRST_GAP[r.conf ?? 2];
  const last = r.reviews?.[r.reviews.length - 1] ?? lastSeen;
  if (!last) return 0.9;
  return Math.pow(0.9, Math.max(0, diffDays(on, last)) / Math.max(1, interval));
}
