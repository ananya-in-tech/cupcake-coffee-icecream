import { useRef } from "react";
import { SHEETS } from "../data";
import { PixelMark, useToast } from "./ui";
import { useEntry } from "./useEntry";
import { url } from "../paths";
import { downloadBackup } from "../store/backup";
import { today } from "../store/dates";
import { reviewQueue, solvedByDate, streaks } from "../store/stats";
import { useStore } from "../store/store";
import { firebaseConfigured } from "../sync/firebase";
import { FOCUS_PLAYLISTS } from "./Music";
import { HelloPill } from "./Hello";

const DEV = "https://github.com/ananya-in-tech";

/** The footer under every tracker page except Settings: today's numbers, every page, and your backup. */
export default function AppFooter() {
  const { state } = useStore();
  const { restore, sync } = useEntry();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const t = today();
  const goal = state.settings.dailyProblems;
  const solvedToday = solvedByDate(state).get(t)?.length ?? 0;
  const streak = streaks(state).goal.current;
  const due = reviewQueue(state).filter((r) => r.next <= t).length;
  const syncText = sync.user ? `Synced as ${sync.user.name || sync.user.email}` : firebaseConfigured ? "Not signed in" : "This browser only";

  return (
    <footer className="app-foot">
      <div className="app-foot-top">
        <div className="app-foot-hero">
          <h2>Show up today. We'll keep count.</h2>
          <HelloPill />
          <div className="app-foot-social">
            <a href={DEV} target="_blank" rel="noreferrer" aria-label="Meet the Developer" title="Meet the Developer"><GithubIcon /></a>
            <a href={FOCUS_PLAYLISTS[0].url} target="_blank" rel="noreferrer" aria-label="Deep Focus playlist on Spotify" title="Deep Focus on Spotify"><SpotifyIcon /></a>
            <a href={url("focus")} aria-label="Focus timer" title="Focus timer"><TimerIcon /></a>
            <a href={url("welcome")} aria-label="About Cupcake Coffee Icecream" title="About Cupcake Coffee Icecream"><span className="pixel-logo"><PixelMark /></span></a>
          </div>
        </div>
        <dl className="app-foot-facts">
          <div><dt>Today</dt><dd>{solvedToday} of {goal} problems</dd></div>
          <div><dt>Goal streak</dt><dd>{streak} {streak === 1 ? "day" : "days"}</dd></div>
          <div><dt>Revisions due</dt><dd>{due ? <a href={url("revise")}>{due} waiting</a> : "All caught up"}</dd></div>
          <div><dt>Sync</dt><dd>{syncText}</dd></div>
        </dl>
      </div>

      <div className="app-foot-cols">
        <nav aria-label="Pages">
          <h3>Navigation</h3>
          <a href={url("dashboard")}>Dashboard</a>
          <a href={url("focus")}>Focus timer</a>
          <a href={url("revise")}>Revision</a>
          <a href={url("contests")}>Contests</a>
          <a href={url("journal")}>Journal</a>
        </nav>
        <nav aria-label="Tracks">
          <h3>Tracks</h3>
          {SHEETS.map((s) => <a key={s.id} href={url(`sheet/${s.id}`)}>{s.short}</a>)}
        </nav>
        <div>
          <h3>Your daily quest</h3>
          <p>Start a focus timer, solve {goal} {goal === 1 ? "problem" : "problems"}, clear your revisions, and play {state.settings.weeklyContests === 1 ? "one contest" : `${state.settings.weeklyContests} contests`} a week. Upsolve one problem you missed.</p>
        </div>
        <div>
          <h3>Keep a backup</h3>
          <p>A full copy of your progress, kept on your own computer.</p>
          <div className="app-foot-pill">
            <span>cupcake-coffee-icecream-{t}.json</span>
            <button type="button" onClick={() => void downloadBackup(state).then(() => toast("Backup saved"))} aria-label="Download a backup" title="Download a backup"><ArrowIcon /></button>
          </div>
          <button type="button" className="app-foot-link" onClick={() => fileRef.current?.click()}>Restore a backup</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) restore(f); e.target.value = ""; }} />
        </div>
      </div>

      <div className="app-foot-bottom">
        <a href={url("settings")}>Settings</a>
        <span>© {new Date().getFullYear()} Cupcake Coffee Icecream</span>
        <span>Your data stays in your browser</span>
      </div>
    </footer>
  );
}

const pixel = { width: 18, height: 18, viewBox: "0 0 9 9", fill: "currentColor", shapeRendering: "crispEdges" as const, "aria-hidden": true };
const TimerIcon = () => <svg {...pixel}><path d="M3 0h3v1H3zM2 2h5v1H2zM1 3h1v4H1zM7 3h1v4H7zM2 7h5v1H2zM4 3h1v3H4zM5 5h1v1H5z" /></svg>;
const ArrowIcon = () => <svg {...pixel}><path d="M1 4h5v1H1zM5 2h1v1H5zM6 3h1v1H6zM7 4h1v1H7zM6 5h1v1H6zM5 6h1v1H5z" /></svg>;
const SpotifyIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 1.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21zm4.8 15.15a.66.66 0 0 1-.9.22c-2.48-1.52-5.6-1.86-9.28-1.02a.66.66 0 1 1-.29-1.28c4.02-.92 7.47-.52 10.25 1.18.31.19.41.6.22.9zm1.28-2.86a.82.82 0 0 1-1.13.27c-2.84-1.75-7.17-2.25-10.53-1.23a.82.82 0 1 1-.48-1.57c3.84-1.17 8.61-.6 11.87 1.4.39.24.51.75.27 1.13zm.11-2.98C14.78 8.79 9.16 8.6 5.9 9.59a.98.98 0 1 1-.57-1.88c3.74-1.13 9.96-.91 13.88 1.42a.98.98 0 0 1-1 1.68z" />
  </svg>
);
const GithubIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.9-.62.07-.6.07-.6 1 .07 1.52 1.03 1.52 1.03.89 1.52 2.34 1.08 2.9.83.09-.64.35-1.08.63-1.33-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.5 9.5 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.93.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2z" />
  </svg>
);
