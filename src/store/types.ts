import type { Area } from "../data";

/** 1 = needed help, 2 = solved but shaky, 3 = clean. Drives the revision schedule. */
export type Confidence = 1 | 2 | 3;
export type Status = "todo" | "learning" | "done";
export type StudyArea = Area | "contest";

/** How a review went. Sets the next due date through SM-2 (see srs.ts). */
export type Grade = "again" | "hard" | "good" | "easy";
export type MistakeTag = "off-by-one" | "edge-case" | "wrong-pattern" | "too-slow";

export interface MistakeEntry {
  tag: MistakeTag;
  on: string;
}

/** Spaced-repetition fields shared by sheet items, your own problems and flashcards. */
export interface Review {
  conf?: Confidence;
  stage?: number;
  /** Next revision date, or null once it no longer needs revising. */
  next?: string | null;
  reviews?: string[];
  /** SM-2 ease factor, 1.3 or higher. */
  ease?: number;
  /** Days between the last review and the next one. */
  interval?: number;
  /** Successful reviews in a row. */
  reps?: number;
  /** Times this was forgotten (rated Again). */
  lapses?: number;
  mistakes?: MistakeEntry[];
  /** Recall-before-reveal results: how often the one-line approach was right. */
  recall?: { right: number; wrong: number };
}

/** A card made from a toggle or callout in a note. */
export interface Flashcard extends Review {
  id: string;
  noteId: string;
  /** Stable hash of the source block, so making cards again doesn't duplicate them. */
  source: string;
  front: string;
  back: string;
  created: string;
}

/** A contest problem you didn't finish, waiting to be upsolved. */
export interface Upsolve {
  id: string;
  platform: string;
  contest: string;
  problem: string;
  link?: string;
  added: string;
  doneOn?: string;
  noteId?: string;
}

/** Your accounts on contest sites. */
export interface Handles {
  codeforces: string;
  leetcode: string;
  atcoder: string;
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
  /** 1 (drained) to 5 (great). */
  energy?: number;
  mood?: number;
  /** Notes edited that day, for activity and streaks. */
  notes?: string[];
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
  /** Show the floating mini timer while a focus session runs. */
  miniTimer: boolean;
  /** Open the mini timer in its own always-on-top window when a session starts, where the browser allows it. */
  miniTimerOnTop: boolean;
  /** Starting a focus session opens the notes for that topic in focus mode. */
  focusOpensNotes: boolean;
  /** Folders with no notes in them yet. */
  noteFolders: string[];
  handles: Handles;
  /** Address of the small proxy that fetches contest data browsers can't reach directly. */
  proxyUrl: string;
  remindRevisions: boolean;
  remindContests: boolean;
  remindStreak: boolean;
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
  cards: Flashcard[];
  upsolves: Upsolve[];
}
