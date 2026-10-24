import { useRef, useState } from "react";
import { useNow, useToast } from "../components/ui";
import { canFloatOnTop } from "../components/MiniTimer";
import { ContactForm } from "../components/Hello";
import { url } from "../paths";
import { GoogleMark, ago } from "../components/SyncStatus";
import { useSync } from "../sync/SyncProvider";
import { downloadBackup } from "../store/backup";
import { defaultState, normalize, useStore } from "../store/store";

function AccountPanel() {
  const { status, user, lastSynced, error, signIn, signOut } = useSync();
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

  const exportData = () => {
    downloadBackup(state);
    toast("Backup downloaded");
  };

  const importData = async (file: File) => {
    try {
      const data = normalize(JSON.parse(await file.text()));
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

      <SettingsGroup title="Your data" note="A copy of everything, kept on your own computer.">
        <section className="panel">
          <h2>Backup and restore</h2>
          <p className="muted small" style={{ margin: 0, maxWidth: "65ch" }}>
            This browser holds {counts.progress} checklist items, {counts.custom} extra problems, {counts.contests} contests and {counts.days} journal days.
            A backup file is a full copy you keep yourself, whether or not you sync. Restore it here, or on another computer.
          </p>
          <div className="row">
            <button className="btn primary" type="button" onClick={exportData}>Download backup</button>
            <button className="btn" type="button" onClick={() => fileRef.current?.click()}>Restore from backup…</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importData(f); e.target.value = ""; }} />
          </div>
        </section>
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
              <span>This erases all progress, contests and journal entries, including the copy in your Google account if you are signed in. Download a backup first if you might want them.</span>
              <button className="btn danger" type="button" onClick={() => { dispatch({ type: "replace", state: defaultState() }); setConfirmReset(false); toast("All data erased"); }}>Erase everything</button>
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
