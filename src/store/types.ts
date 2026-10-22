import type { Area } from "../data";
import type { BackgroundPrefs } from "../background/prefs";

/** 1 = needed help, 2 = solved but shaky, 3 = clean. Drives the revision schedule. */
export type Confidence = 1 | 2 | 3;
export type Status = "todo" | "learning" | "done";
export type StudyArea = Area | "contest";

/** Spaced-repetition fields shared by sheet items and your own problems. */
export interface Review {
  conf?: Confidence;
  stage?: number;
  /** Next revision date, or null once it no longer needs revising. */
  next?: string | null;
  reviews?: string[];
}

export interface ItemProgress extends Review {
  status: Status;
  doneOn?: string;
  note?: string;
  starred?: boolean;
  link?: string;
}

export interface CustomProblem extends Review {
  id: string;
  date: string;
  name: string;
  link?: string;
  platform: string;
  topic: string;
  diff: "E" | "M" | "H";
  note?: string;
}

export interface Contest {
  id: string;
  date: string;
  platform: string;
  name: string;
  solved: number;
  total: number;
  rank?: number;
  rating?: number;
  upsolved?: number;
  note?: string;
}

export interface DayLog {
  minutes: Partial<Record<StudyArea, number>>;
  note?: string;
}

/** What a stretch of focused time was spent on: an area, optionally narrowed to a sheet and one of its categories. */
export interface FocusTag {
  area: StudyArea;
  sheetId?: string;
  /** A section (or group, for single-section sheets) title within the sheet. */
  category?: string;
  label?: string;
}

export interface FocusSession extends FocusTag {
  id: string;
  date: string;
  /** Epoch ms when the session started. */
  start: number;
  minutes: number;
  note?: string;
}

export interface RunningTimer extends FocusTag {
  startedAt: number;
  /** Total ms spent paused so far. */
  pausedMs: number;
  /** Epoch ms when the current pause began, or null while running. */
  pausedAt: number | null;
  /** Optional target length in minutes. */
  target?: number;
}

export interface Settings {
  name: string;
  targetDate: string;
  startDate: string;
  dailyProblems: number;
  weeklyContests: number;
  theme: "system" | "light" | "dark";
  /** Set once you leave the landing page, so later visits open the dashboard. */
  onboarded: boolean;
  /** Spotify playlist, album or track link for the focus music player. */
  spotifyUrl: string;
  /** Display name for that link, when known. */
  spotifyName: string;
  /** Open the music player whenever a focus session starts. */
  musicWithTimer: boolean;
  /** Which time-of-day scene shows: follow the local clock, or a scene you chose. */
  background: BackgroundPrefs;
}

export interface State {
  version: 1;
  settings: Settings;
  progress: Record<string, ItemProgress>;
  custom: CustomProblem[];
  contests: Contest[];
  days: Record<string, DayLog>;
  sessions: FocusSession[];
  timer: RunningTimer | null;
}
