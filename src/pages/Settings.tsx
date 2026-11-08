import { useRef, useState } from "react";
import { useNow, useToast } from "../components/ui";
import { canFloatOnTop } from "../components/MiniTimer";
import { ContactForm } from "../components/Hello";
import { url } from "../paths";
import { GoogleMark, SyncButton, ago } from "../components/SyncStatus";
import { useSync } from "../sync/SyncProvider";
import { backupToGitHub, forgetGitHub, readGitHub, saveGitHub, validRepo } from "../sync/github";
import { downloadBackup, downloadNotesZip, restoreBackup } from "../store/backup";
import { defaultState, useStore } from "../store/store";
import { safeLink } from "../store/links";
import { backgroundSyncSupported, isInstalled, useInstall, useOnline } from "../pwa";
import { eraseAllNotes, liveNotes, useAllNotes } from "../notes/store";
import { isNative } from "../platform";

function AccountPanel() {
  const { status, user, lastSynced, error, signIn, signOut, notesSynced } = useSync();
  const toast = useToast();
  const now = useNow(!!user, 30000);
  const [confirmOut, setConfirmOut] = useState(false);

  if (status === "unavailable")
    return (
      <section className="panel">
        <h2>Account and sync</h2>
        <p className="muted small" style={{ margin: 0, maxWidth: "65ch" }}>
          Google sign-in isn't set up for this copy of the app, so progress is saved in this browser only. Add your Firebase keys to <code>.env.local</code> (see the README) to sync across devices.
        </p>
      </section>
    );

  return (
    <section className="panel">
      <h2>Account and sync</h2>
      {user ? (
        <>
          <div className="account">
            {user.photo && <img src={user.photo} alt="" referrerPolicy="no-referrer" />}
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600 }}>{user.name || user.email}</div>
              <div className="muted small">{user.email}</div>
            </div>
            <span className="spacer" />
            {confirmOut ? (
              <span className="row" style={{ gap: 6 }}>
                <span className="small muted">Your progress stays in this browser too.</span>
                <button type="button" className="btn sm" onClick={async () => { await signOut(); setConfirmOut(false); toast("Signed out"); }}>Sign out</button>
                <button type="button" className="btn sm" onClick={() => setConfirmOut(false)}>Cancel</button>
              </span>
            ) : (
              <button type="button" className="btn sm" onClick={() => setConfirmOut(true)}>Sign out…</button>
            )}
          </div>
          <SyncButton />
          <div className="small muted">
            Notes {notesSynced ? `last synced ${new Date(notesSynced).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` : "haven't synced yet"}.{" "}
            {backgroundSyncSupported() && isInstalled() ? "They sync when the app opens and once a day in the background." : "They sync when the app opens, every 24 hours while it stays open, and when you press Sync now."}
          </div>
          <div className="small muted">
            {status === "synced" && lastSynced ? `Synced ${ago(lastSynced, now)}. Changes save to your account within a couple of seconds and appear on your other devices.` : status === "saving" ? "Saving to your account…" : status === "connecting" ? "Connecting to your account…" : null}
          </div>
        </>
      ) : (
        <>
          <p className="muted small" style={{ margin: 0, maxWidth: "65ch" }}>
            Sign in to save your progress to your Google account and keep it in sync on your laptop and phone. If this browser and your account both have data, they're merged, so nothing is lost.
          </p>
          <div>
            <button type="button" className="btn google" onClick={async () => { if (await signIn()) toast("Signed in. Your progress is syncing"); }}>
              <GoogleMark /> Sign in with Google
            </button>
          </div>
        </>
      )}
      {error && <div className="sync-error" role="alert">{error}</div>}
    </section>
  );
}

export default function Settings() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const s = state.settings;

  const sync = useSync();
  const notes = liveNotes(useAllNotes());
  const exportData = async () => {
    await downloadBackup(state);
    toast("Backup downloaded");
  };

  const importData = async (file: File) => {
    try {
      const data = await restoreBackup(JSON.parse(await file.text()));
      dispatch({ type: "replace", state: data });
      toast("Backup restored");
    } catch {
      toast("That file isn't a Cupcake Coffee Icecream backup");
    }
  };

  const counts = {
    progress: Object.keys(state.progress).length,
    custom: state.custom.length,
    contests: state.contests.length,
    days: Object.keys(state.days).length,
    notes: notes.length,
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="label">Settings</div>
          <h1>Your plan</h1>
        </div>
      </div>

      <SettingsGroup title="Account" note="Who you are signed in as and where your progress is saved.">
        <AccountPanel />
      </SettingsGroup>

      <SettingsGroup title="Profile" note="How the tracker greets you.">
        <section className="panel">
          <h2>Your profile</h2>
          <div className="form-grid">
            <div className="field"><label htmlFor="s-name">Your name</label><input type="text" id="s-name" value={s.name} onChange={(e) => dispatch({ type: "settings", patch: { name: e.target.value } })} placeholder="Shown on the dashboard" /></div>
          </div>
        </section>
      </SettingsGroup>

      <SettingsGroup title="Goals" note="Your prep window and the daily targets the dashboard, streaks and footer count against.">
        <section className="panel">
          <h2>Prep dates</h2>
          <div className="form-grid">
            <div className="field"><label htmlFor="s-start">Prep started</label><input type="date" id="s-start" value={s.startDate} onChange={(e) => e.target.value && dispatch({ type: "settings", patch: { startDate: e.target.value } })} /></div>
            <div className="field"><label htmlFor="s-target">Target interview date</label><input type="date" id="s-target" value={s.targetDate} onChange={(e) => e.target.value && dispatch({ type: "settings", patch: { targetDate: e.target.value } })} /></div>
          </div>
        </section>
        <section className="panel">
          <h2>Targets</h2>
          <div className="form-grid">
            <div className="field"><label htmlFor="s-daily">Problems per day</label><input type="number" id="s-daily" min={1} max={20} value={s.dailyProblems} onChange={(e) => dispatch({ type: "settings", patch: { dailyProblems: Math.max(1, Number(e.target.value) || 1) } })} /></div>
            <div className="field"><label htmlFor="s-weekly">Contests per week</label><input type="number" id="s-weekly" min={0} max={7} value={s.weeklyContests} onChange={(e) => dispatch({ type: "settings", patch: { weeklyContests: Math.max(0, Number(e.target.value) || 0) } })} /></div>
          </div>
        </section>
      </SettingsGroup>

      <SettingsGroup title="Appearance" note="How the site looks on this device.">
        <section className="panel">
          <h2>Theme</h2>
          <p className="muted small" style={{ margin: 0, maxWidth: "65ch" }}>
            System follows your device's light or dark setting. The sun and moon button in the header switches straight between light and dark.
          </p>
          <div className="seg" role="group" aria-label="Theme">
            {(["system", "light", "dark"] as const).map((t) => (
              <button key={t} type="button" aria-pressed={s.theme === t} onClick={() => dispatch({ type: "settings", patch: { theme: t } })}>{t[0].toUpperCase() + t.slice(1)}</button>
            ))}
          </div>
        </section>
      </SettingsGroup>

      <SettingsGroup title="Focus timer" note="What appears while a focus session is running.">
        <section className="panel">
          <h2>Mini timer</h2>
          <p className="muted small" style={{ margin: 0, maxWidth: "65ch" }}>
            While a focus session runs, a small player floats in the corner of every page so you can pause, save, reset or jump back to Focus.
          </p>
          <label className="check-row">
            <input type="checkbox" className="check" checked={s.miniTimer} onChange={(e) => dispatch({ type: "settings", patch: e.target.checked ? { miniTimer: true } : { miniTimer: false, miniTimerOnTop: false } })} />
            <span>Show the mini timer during a focus session</span>
          </label>
          <label className="check-row">
            <input type="checkbox" className="check" checked={s.miniTimerOnTop} disabled={!s.miniTimer || !canFloatOnTop()} onChange={(e) => dispatch({ type: "settings", patch: { miniTimerOnTop: e.target.checked } })} />
            <span>
              Keep it on top of all other apps
              <span className="muted small" style={{ display: "block" }}>
                {canFloatOnTop()
                  ? "While a session is running, the mini timer moves into its own small window that stays above every app, even when this tab is in the background. It closes when the session ends."
                  : "This browser can't open always-on-top windows. It works in Chrome and Edge on a computer."}
              </span>
            </span>
          </label>
        </section>
        <section className="panel">
          <h2>Focus music</h2>
          <label className="check-row">
            <input type="checkbox" className="check" checked={s.musicWithTimer} onChange={(e) => dispatch({ type: "settings", patch: { musicWithTimer: e.target.checked } })} />
            <span>
              Bring up the music player when a session starts
              <span className="muted small" style={{ display: "block" }}>Now playing: {s.spotifyName || "your Spotify link"}. Pick playlists or connect Spotify on the <a href={url("focus")}>Focus page</a>.</span>
            </span>
          </label>
        </section>
      </SettingsGroup>

      <SettingsGroup title="Contests" note="Your handles, for pulling in ratings automatically.">
        <section className="panel">
          <h2>Contest accounts</h2>
          <div className="form-grid">
            {(["codeforces", "atcoder"] as const).map((id) => (
              <div className="field" key={id}>
                <label htmlFor={"h-" + id}>{{ codeforces: "Codeforces", atcoder: "AtCoder" }[id]} handle</label>
                <input type="text" id={"h-" + id} autoComplete="off" spellCheck={false} value={s.handles[id]} onChange={(e) => dispatch({ type: "settings", patch: { handles: { ...s.handles, [id]: e.target.value.trim() } } })} />
              </div>
            ))}
          </div>
          <div className="field">
            <label htmlFor="s-proxy">Helper address</label>
            <input type="url" id="s-proxy" placeholder="https://cci-helper.you.workers.dev" value={s.proxyUrl} onChange={(e) => dispatch({ type: "settings", patch: { proxyUrl: safeLink(e.target.value.trim()) ?? "" } })} />
            <span className="muted small">
              Ratings come from Codeforces' official API and AtCoder's own history file. LeetCode has no official API, so log its contests by hand.
              The Android app reads both sites directly. On the website, AtCoder and Spotify search need the free helper in the <code>worker</code> folder (see the README).
            </span>
          </div>
        </section>
      </SettingsGroup>

      <SettingsGroup title="Reminders" note="Shown when the app opens. Exact-time alerts would need a push server.">
        <section className="panel">
          <h2>Reminders</h2>
          {([["remindRevisions", "Revisions that are due"], ["remindContests", "Contests starting within 24 hours"], ["remindStreak", "Your streak, in the evening if nothing's logged"]] as const).map(([key, label]) => (
            <label className="check-row" key={key}>
              <input type="checkbox" className="check" checked={s[key]} onChange={(e) => dispatch({ type: "settings", patch: { [key]: e.target.checked } })} />
              <span>{label}</span>
            </label>
          ))}
          <NotificationSetting />
        </section>
      </SettingsGroup>

      <SettingsGroup title="App" note="Install it for offline use, with its own window and icon.">
        <InstallPanel />
      </SettingsGroup>

      <SettingsGroup title="Your data" note="A copy of everything, kept on your own computer.">
        <section className="panel">
          <h2>Backup and restore</h2>
          <p className="muted small" style={{ margin: 0, maxWidth: "65ch" }}>
            This browser holds {counts.progress} checklist items, {counts.custom} extra problems, {counts.contests} contests, {counts.days} journal days and {counts.notes} notes.
            A backup file is a full copy you keep yourself, whether or not you sync. Restoring one replaces your progress and merges its notes with yours, keeping the newer copy of each.
          </p>
          <div className="row">
            <button className="btn primary" type="button" onClick={exportData}>Download backup</button>
            <button className="btn" type="button" onClick={() => fileRef.current?.click()}>Restore from backup…</button>
            <button className="btn" type="button" disabled={!counts.notes} onClick={() => void downloadNotesZip().then(() => toast("Notes downloaded as Markdown"))}>Download notes as .md</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importData(f); e.target.value = ""; }} />
          </div>
        </section>
      </SettingsGroup>

      <SettingsGroup title="GitHub backup" note="A commit of everything to a private repository of yours.">
        <GitHubPanel />
      </SettingsGroup>

      <SettingsGroup title="Contact" note="Questions, ideas, bugs, or just a hello: they go straight to the developer.">
        <section className="panel">
          <h2>Contact the developer</h2>
          <ContactForm />
        </section>
      </SettingsGroup>

      <SettingsGroup title="Danger zone" note="These can't be undone. Download a backup first." danger>
        <section className="panel">
          <h2>Erase all data</h2>
          {confirmReset ? (
            <div className="row">
              <span>This erases all progress, contests, journal entries and notes, including the copies in your Google account if you are signed in. Download a backup first if you might want them.</span>
              <button className="btn danger" type="button" onClick={async () => { dispatch({ type: "replace", state: defaultState() }); await eraseAllNotes(); await sync.eraseCloud().catch(() => {}); setConfirmReset(false); toast("All data erased"); }}>Erase everything</button>
              <button className="btn" type="button" onClick={() => setConfirmReset(false)}>Cancel</button>
            </div>
          ) : (
            <>
              <p className="muted small" style={{ margin: 0, maxWidth: "65ch" }}>Start over with an empty tracker. Your settings go back to their defaults too.</p>
              <div><button className="btn danger" type="button" onClick={() => setConfirmReset(true)}>Erase all data…</button></div>
            </>
          )}
        </section>
      </SettingsGroup>
    </div>
  );
}

function NotificationSetting() {
  const toast = useToast();
  const [perm, setPerm] = useState(() => ("Notification" in window ? Notification.permission : "denied"));
  if (!("Notification" in window)) return null;
  if (perm === "granted") return <div className="small muted">System notifications are on for this device.</div>;
  if (perm === "denied") return <div className="small muted">Notifications are blocked for this site, so reminders appear inside the app only.</div>;
  return (
    <div>
      <button type="button" className="btn sm" onClick={() => void Notification.requestPermission().then((p) => { setPerm(p); if (p === "granted") toast("Notifications on"); })}>Also show system notifications</button>
    </div>
  );
}

function InstallPanel() {
  const { canInstall, install } = useInstall();
  const online = useOnline();
  if (isNative())
    return (
      <section className="panel">
        <h2>Android app</h2>
        <p className="muted small" style={{ margin: 0, maxWidth: "65ch" }}>
          Everything works offline. Your progress and notes sync with your Google account when you open the app, every 24 hours while it's open, and when you press Sync now. Reminders come from your phone, on time, even when the app is closed.
        </p>
        <span className="chip">{online ? "Online" : "Offline: changes are saved here"}</span>
      </section>
    );
  return (
    <section className="panel">
      <h2>Install the app</h2>
      <p className="muted small" style={{ margin: 0, maxWidth: "65ch" }}>
        {isInstalled()
          ? "You're using the installed app. Everything works offline."
          : canInstall
            ? "On Windows 11, install it from Edge or Chrome to get its own window and a Start menu entry. It runs fully offline and syncs with your Google account."
            : "On Windows 11, open this site in Edge or Chrome and choose Install from the address bar or the browser menu. The app also works offline in this browser after your first visit."}
      </p>
      <div className="install-row">
        {canInstall && <button type="button" className="btn primary sm" onClick={() => void install()}>Install</button>}
        <span className="chip">{online ? "Online" : "Offline: changes are saved here"}</span>
      </div>
    </section>
  );
}

function GitHubPanel() {
  const { state } = useStore();
  const toast = useToast();
  const [config, setConfig] = useState(readGitHub);
  const [token, setToken] = useState("");
  const [repo, setRepo] = useState(config?.repo ?? "");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const run = async () => {
    if (!config) return;
    setBusy(true);
    setProblem(null);
    try {
      const { files } = await backupToGitHub(state, config);
      const next = { ...config, lastBackup: Date.now() };
      saveGitHub(next);
      setConfig(next);
      toast(`Backed up ${files} files to GitHub`);
    } catch (e) {
      setProblem(e instanceof TypeError ? "Couldn't reach GitHub. Check you're online" : (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel">
      <h2>Backup to GitHub</h2>
      {config ? (
        <>
          <div className="small muted">
            Backing up to <b>{config.repo}</b>. {config.lastBackup ? `Last backup ${new Date(config.lastBackup).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}.` : "No backups yet."}
          </div>
          <div className="row">
            <button type="button" className="btn primary sm" disabled={busy} onClick={() => void run()}>{busy ? "Backing up…" : "Back up now"}</button>
            <button type="button" className="btn sm" onClick={() => { forgetGitHub(); setConfig(null); setToken(""); toast("Token removed from this device"); }}>Remove token</button>
          </div>
        </>
      ) : (
        <>
          <p className="muted small" style={{ margin: 0, maxWidth: "65ch" }}>
            Create a <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">fine-grained token ↗</a> limited to one private repository, with Contents set to read and write. The token is stored on this device only and is never synced or put in a backup.
          </p>
          <div className="form-grid">
            <div className="field"><label htmlFor="gh-repo">Repository</label><input type="text" id="gh-repo" placeholder="you/prep-backup" spellCheck={false} value={repo} onChange={(e) => setRepo(e.target.value)} /></div>
            <div className="field"><label htmlFor="gh-token">Token</label><input type="password" id="gh-token" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} /></div>
          </div>
          <div>
            <button
              type="button"
              className="btn sm"
              disabled={!token.trim() || !validRepo(repo)}
              onClick={() => {
                const c = { token: token.trim(), repo: repo.trim() };
                saveGitHub(c);
                setConfig(c);
                setToken("");
              }}
            >
              Save
            </button>
          </div>
        </>
      )}
      {problem && <div className="sync-error" role="alert">{problem}</div>}
    </section>
  );
}

/** One kind of setting: a heading, a line on what it's for, and its panels. */
function SettingsGroup({ title, note, danger, children }: { title: string; note: string; danger?: boolean; children: React.ReactNode }) {
  const id = "set-" + title.toLowerCase().replace(/\W+/g, "-");
  return (
    <section className={"settings-group" + (danger ? " danger" : "")} aria-labelledby={id}>
      <div className="settings-group-head">
        <h2 id={id} className="label">{title}</h2>
        <p>{note}</p>
      </div>
      {children}
    </section>
  );
}
