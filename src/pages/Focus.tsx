import { useCallback, useEffect, useRef, useState } from "react";
import TagPicker from "../components/TagPicker";
import { FOCUS_PLAYLISTS, useMusic } from "../components/Music";
import { toSpotifyUri } from "../spotify/iframeApi";
import { SpotifySearch } from "../components/SpotifySearch";
import { isNative } from "../platform";
import { connectSpotify, disconnectSpotify, fetchMe, fetchMyPlaylists, isConnected, redirectAllowed, spotifyAccountConfigured, type MyPlaylist } from "../spotify/account";
import { AREA_COLOR, Meter, Ring, useNow, useToast } from "../components/ui";
import { addDays, fmt, fmtLong, today } from "../store/dates";
import { AREA_LABEL, fmtClock, fmtMinutes, tagLabel, totalsByCategory } from "../store/focus";
import { timerElapsed, useStore } from "../store/store";
import type { FocusTag, StudyArea } from "../store/types";
import { openTopicNotes } from "../notes/topic";

const TARGETS = [0, 25, 50, 90];
const RANGES = [
  { id: "7", label: "7 days", days: 7 },
  { id: "30", label: "30 days", days: 30 },
  { id: "all", label: "All time", days: 0 },
];
const clock = (ms: number) => new Date(ms).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

export default function Focus() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const timer = state.timer;
  const now = useNow(!!timer && !timer.pausedAt);
  const last = state.sessions[state.sessions.length - 1];
  const [draft, setDraft] = useState<FocusTag>(() => (last ? { area: last.area, sheetId: last.sheetId, category: last.category } : { area: "dsa", sheetId: "dsa" }));
  const [target, setTarget] = useState(timer?.target ?? 50);
  const [editingTag, setEditingTag] = useState(false);
  const [note, setNote] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [range, setRange] = useState("7");

  const elapsed = timer ? timerElapsed(timer, now) : 0;
  const targetMs = (timer?.target ?? 0) * 60000;

  // Tell you once when the target length is reached.
  const announced = useRef(false);
  useEffect(() => {
    if (!timer || !targetMs) return;
    if (elapsed >= targetMs && !announced.current) {
      announced.current = true;
      toast(`${timer.target} minutes done. Take a 5-minute break, then save the session`);
    }
    if (elapsed < targetMs) announced.current = false;
  }, [elapsed, targetMs, timer, toast]);

  const t = today();
  const todaySessions = state.sessions.filter((s) => s.date === t).sort((a, b) => b.start - a.start);
  const todayMin = todaySessions.reduce((a, s) => a + s.minutes, 0) + Math.floor(elapsed / 60000);
  const r = RANGES.find((x) => x.id === range)!;
  const from = r.days ? addDays(t, -(r.days - 1)) : "";
  const totals = totalsByCategory(state.sessions, from);
  const byArea = (Object.keys(AREA_LABEL) as StudyArea[]).map((a) => ({ a, m: totals.filter((x) => x.tag.area === a).reduce((s, x) => s + x.minutes, 0) }));
  const rangeTotal = byArea.reduce((s, x) => s + x.m, 0);
  const maxCat = Math.max(1, ...totals.map((x) => x.minutes));
  const recent = [...state.sessions].sort((a, b) => b.start - a.start).slice(0, 30);

  const stop = () => {
    const mins = Math.round(elapsed / 60000);
    dispatch({ type: "stopTimer", note });
    setNote("");
    setEditingTag(false);
    toast(mins >= 1 ? `Saved ${fmtMinutes(mins)} to ${timer ? tagLabel(timer) : ""}` : "Under a minute, so nothing was saved");
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="label">Time tracker</div>
          <h1>Focus</h1>
          <p>Start the timer when you sit down, tag it with the topic, and stop it when you're done. The time is added to that category and to your daily totals.</p>
        </div>
        <div style={{ textAlign: "right" }}>
          <div className="num" style={{ fontSize: 30, fontWeight: 600, lineHeight: 1 }}>{fmtMinutes(todayMin)}</div>
          <div className="muted small">focused today</div>
        </div>
      </div>

      <div className="grid-2">
        <div className="stack">
          <section className="panel focus-card" style={{ "--c": timer ? AREA_COLOR[timer.area] : AREA_COLOR[draft.area] } as React.CSSProperties}>
            {!timer ? (
              <>
                <h2>What are you working on?</h2>
                <TagPicker value={draft} onChange={setDraft} idPrefix="ft" />
                <div className="row">
                  <span className="small muted">Session length</span>
                  <div className="seg" role="group" aria-label="Session length">
                    {TARGETS.map((m) => (
                      <button key={m} type="button" aria-pressed={target === m} onClick={() => setTarget(m)}>{m ? `${m} min` : "Open"}</button>
                    ))}
                  </div>
                </div>
                <label className="check-row">
                  <input type="checkbox" className="check" checked={state.settings.focusOpensNotes} onChange={(e) => dispatch({ type: "settings", patch: { focusOpensNotes: e.target.checked } })} />
                  <span>Open the notes for this topic in focus mode</span>
                </label>
                <div>
                  <button
                    type="button"
                    className="btn primary big"
                    onClick={() => {
                      dispatch({ type: "startTimer", tag: draft, target: target || undefined });
                      toast("Timer started");
                      if (state.settings.focusOpensNotes) void openTopicNotes(draft);
                    }}
                  >
                    ▶ Start focus
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="timer-face">
                  {targetMs ? <Ring value={Math.min(elapsed, targetMs)} total={targetMs} color="var(--c)" size={120} label={fmtClock(elapsed)} /> : null}
                  <div style={{ minWidth: 0 }}>
                    <div className="label">{timer.pausedAt ? "Paused" : "Focusing"} · since {clock(timer.startedAt)}</div>
                    {!targetMs && <div className="clock num">{fmtClock(elapsed)}</div>}
                    <div className="timer-tag">{tagLabel(timer, true)}</div>
                    {targetMs > 0 && <div className="small muted">{elapsed >= targetMs ? `Target of ${timer.target} min reached` : `${fmtClock(targetMs - elapsed)} left of ${timer.target} min`}</div>}
                    <button type="button" className="btn sm" style={{ marginTop: 8 }} onClick={() => { setDraft({ area: timer.area, sheetId: timer.sheetId, category: timer.category, label: timer.label }); setEditingTag((v) => !v); }}>
                      {editingTag ? "Close" : "Change topic"}
                    </button>
                  </div>
                </div>
                {editingTag && (
                  <div className="stack" style={{ gap: 10 }}>
                    <TagPicker value={draft} onChange={setDraft} idPrefix="fr" />
                    <div><button type="button" className="btn primary sm" onClick={() => { dispatch({ type: "retagTimer", tag: draft, target: timer.target }); setEditingTag(false); }}>Use this topic</button></div>
                  </div>
                )}
                <div className="field">
                  <label htmlFor="f-note">Note for this session (optional)</label>
                  <input type="text" id="f-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Finished lecture 2, stuck on Aggressive Cows" />
                </div>
                <div className="row">
                  {timer.pausedAt ? (
                    <button type="button" className="btn primary" onClick={() => dispatch({ type: "resumeTimer" })}>▶ Resume</button>
                  ) : (
                    <button type="button" className="btn" onClick={() => dispatch({ type: "pauseTimer" })}>❚❚ Pause</button>
                  )}
                  <button type="button" className="btn primary" onClick={stop}>■ Stop and save</button>
                  <span className="spacer" />
                  {confirmDiscard ? (
                    <>
                      <button type="button" className="btn danger sm" onClick={() => { dispatch({ type: "discardTimer" }); setConfirmDiscard(false); }}>Discard {fmtMinutes(Math.floor(elapsed / 60000))}</button>
                      <button type="button" className="btn sm" onClick={() => setConfirmDiscard(false)}>Keep</button>
                    </>
                  ) : (
                    <button type="button" className="btn sm" onClick={() => setConfirmDiscard(true)}>Discard</button>
                  )}
                </div>
              </>
            )}
          </section>

          <MusicCard />

          <ManualEntry />

          <section className="panel">
            <div className="panel-head"><h2>Today's sessions</h2><span className="muted small">{fmtLong(t)}</span></div>
            {todaySessions.length === 0 ? (
              <div className="empty">No saved sessions today yet.</div>
            ) : (
              <SessionList sessions={todaySessions} onDelete={(id) => dispatch({ type: "deleteSession", id })} />
            )}
          </section>
        </div>

        <div className="stack">
          <section className="panel">
            <div className="panel-head">
              <h2>Where your time went</h2>
              <div className="seg" role="group" aria-label="Range">
                {RANGES.map((x) => <button key={x.id} type="button" aria-pressed={range === x.id} onClick={() => setRange(x.id)}>{x.label}</button>)}
              </div>
            </div>
            {rangeTotal === 0 ? (
              <div className="empty">Nothing tracked in this range yet. Start the timer to see your time split by topic.</div>
            ) : (
              <>
                <div className="stacked" aria-label="Time by area">
                  {byArea.filter((x) => x.m).map((x) => (
                    <i key={x.a} style={{ flex: x.m, background: AREA_COLOR[x.a] }} title={`${AREA_LABEL[x.a]}: ${fmtMinutes(x.m)}`} />
                  ))}
                </div>
                <div className="row small" style={{ gap: "6px 16px" }}>
                  {byArea.map((x) => (
                    <span key={x.a} className="row" style={{ gap: 6 }}>
                      <span className="sw" style={{ background: AREA_COLOR[x.a] }} />
                      {AREA_LABEL[x.a]} <b className="num">{fmtMinutes(x.m)}</b>
                      <span className="muted num">{Math.round((x.m / rangeTotal) * 100)}%</span>
                    </span>
                  ))}
                </div>
                <div className="label" style={{ marginTop: 6 }}>By topic</div>
                <div className="bars">
                  {totals.slice(0, 15).map((c) => (
                    <div className="bar cat-bar" key={c.key}>
                      <span title={tagLabel(c.tag, true)}>{tagLabel(c.tag)}</span>
                      <Meter value={c.minutes} total={maxCat} color={AREA_COLOR[c.tag.area]} />
                      <span className="num">{fmtMinutes(c.minutes)}</span>
                    </div>
                  ))}
                </div>
                <div className="small muted num">{fmtMinutes(rangeTotal)} total{r.days ? ` · ${fmtMinutes(rangeTotal / r.days)} a day on average` : ""}</div>
              </>
            )}
          </section>

          <section className="panel">
            <div className="panel-head"><h2>Recent sessions</h2><span className="muted small">last {recent.length}</span></div>
            {recent.length === 0 ? <div className="empty">Your saved sessions will appear here.</div> : <SessionList sessions={recent} showDate onDelete={(id) => dispatch({ type: "deleteSession", id })} />}
          </section>
        </div>
      </div>
    </div>
  );
}

function SessionList({ sessions, showDate, onDelete }: { sessions: { id: string; start: number; minutes: number; date: string; note?: string; area: StudyArea; sheetId?: string; category?: string; label?: string }[]; showDate?: boolean; onDelete: (id: string) => void }) {
  const [confirm, setConfirm] = useState<string | null>(null);
  return (
    <div className="list">
      {sessions.map((s) => (
        <div className="li" key={s.id}>
          <div style={{ minWidth: 0 }}>
            <div className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
              <span className="sw" style={{ background: AREA_COLOR[s.area] }} />
              <span style={{ minWidth: 0 }}>{tagLabel(s)}</span>
            </div>
            <div className="sub">
              {showDate ? `${fmt(s.date)} · ` : ""}{clock(s.start)}–{clock(s.start + s.minutes * 60000)}{s.note ? ` · ${s.note}` : ""}
            </div>
          </div>
          <div className="row" style={{ gap: 4, flexWrap: "nowrap" }}>
            <span className="num">{fmtMinutes(s.minutes)}</span>
            {confirm === s.id ? (
              <>
                <button type="button" className="btn danger sm" onClick={() => { onDelete(s.id); setConfirm(null); }}>Delete</button>
                <button type="button" className="btn sm" onClick={() => setConfirm(null)}>Keep</button>
              </>
            ) : (
              <button type="button" className="icon-btn" aria-label="Delete session" onClick={() => setConfirm(s.id)}>×</button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Focus music: the Spotify player is embedded here, with presets, your own playlists and any link. */
function MusicCard() {
  const { state, dispatch } = useStore();
  const music = useMusic();
  const toast = useToast();
  const { spotifyUrl, musicWithTimer } = state.settings;
  const current = toSpotifyUri(spotifyUrl);
  const [link, setLink] = useState("");
  const slotRef = useCallback((el: HTMLDivElement | null) => music.setSlot(el), [music.setSlot]);

  return (
    <section className="panel" aria-labelledby="music-h">
      <div className="panel-head">
        <h2 id="music-h">Focus music</h2>
        <span className="row" style={{ gap: 6 }}>
          {!isNative() && <a className="btn sm" href="https://accounts.spotify.com/login?continue=https%3A%2F%2Fopen.spotify.com%2F" target="_blank" rel="noreferrer">Log in to Spotify ↗</a>}
          <button type="button" className="btn sm" onClick={music.reload} title="Reload the player, e.g. after logging in">Reload player</button>
        </span>
      </div>
      <div className="preset-row" role="group" aria-label="Focus playlists">
        {FOCUS_PLAYLISTS.map((p) => (
          <button key={p.url} type="button" className="preset" aria-pressed={toSpotifyUri(p.url) === current} onClick={() => music.playLink(p.url, p.name)}>{p.name}</button>
        ))}
      </div>

      <div ref={slotRef} className="music-slot">{music.error ?? "Loading Spotify…"}</div>

      <SpotifySearch />

      {/* Connecting a Spotify account stays on the website; the app uses search instead. */}
      {!isNative() && <MyPlaylists current={current} />}

      <form
        className="row"
        style={{ flexWrap: "nowrap" }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!toSpotifyUri(link)) {
            toast("Paste a Spotify playlist, album or track link (Share → Copy link)");
            return;
          }
          music.playLink(link, "");
          setLink("");
        }}
      >
        <input type="url" id="spotify-link" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Paste any Spotify playlist, album or track link" aria-label="Spotify link" />
        <button type="submit" className="btn sm">Play</button>
      </form>
      <label className="row small" style={{ gap: 8, cursor: "pointer" }}>
        <input type="checkbox" id="music-with-timer" checked={musicWithTimer} onChange={(e) => dispatch({ type: "settings", patch: { musicWithTimer: e.target.checked } })} />
        Bring up the player when I start a focus session from another page
      </label>
      <div className="small muted">
        {isNative()
          ? "The player here plays 30-second previews. For full songs, use Open in Spotify on a search result."
          : "To hear full songs, log in to Spotify in this browser, then press Reload player. Without logging in, Spotify plays 30-second previews."}{" "}
        If you leave this page while music is playing, it keeps playing in a small player in the corner.
      </div>
    </section>
  );
}

/** Your own Spotify playlists, after connecting your account. */
function MyPlaylists({ current }: { current: string | null }) {
  const music = useMusic();
  const [connected, setConnected] = useState(isConnected);
  const [me, setMe] = useState<string | null>(null);
  const [lists, setLists] = useState<MyPlaylist[] | null>(null);
  const [error, setError] = useState<string | null>(() => {
    const e = sessionStorage.getItem("cupcake:spotify-error");
    sessionStorage.removeItem("cupcake:spotify-error");
    return e;
  });

  useEffect(() => {
    if (!connected) return;
    let cancelled = false;
    Promise.all([fetchMe(), fetchMyPlaylists()])
      .then(([m, p]) => {
        if (cancelled) return;
        setMe(m.name);
        setLists(p);
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setError(e.message);
        setConnected(isConnected());
      });
    return () => {
      cancelled = true;
    };
  }, [connected]);

  if (!spotifyAccountConfigured)
    return (
      <div className="small muted">
        To pick from your own Spotify playlists here, add a Spotify Client ID (see the README). Until then, paste a playlist link below.
      </div>
    );

  if (!connected)
    return (
      <div className="row" style={{ gap: 10 }}>
        {redirectAllowed() ? (
          <button type="button" className="btn" onClick={connectSpotify}>Connect Spotify to see your playlists</button>
        ) : (
          <span className="small muted">
            Spotify only allows connecting from https or 127.0.0.1. Open <a href={window.location.href.replace("//localhost", "//127.0.0.1")}>this page on 127.0.0.1</a> to connect.
          </span>
        )}
        {error && <span className="sync-error">{error}</span>}
      </div>
    );

  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="row small" style={{ gap: 8 }}>
        <span className="muted">Your playlists{me ? ` · ${me}` : ""}</span>
        <span className="spacer" />
        <button type="button" className="btn sm" onClick={() => { disconnectSpotify(); setConnected(false); setLists(null); }}>Disconnect</button>
      </div>
      {error && <div className="sync-error">{error}</div>}
      {lists === null && !error ? (
        <div className="small muted">Loading your playlists…</div>
      ) : lists && lists.length === 0 ? (
        <div className="small muted">No playlists found in your account.</div>
      ) : (
        <div className="my-playlists">
          {lists?.map((p) => (
            <button key={p.id} type="button" className="my-pl" aria-pressed={p.uri === current} onClick={() => music.playLink(`https://open.spotify.com/playlist/${p.id}`, p.name)} title={`${p.name} · ${p.tracks} songs`}>
              {p.image ? <img src={p.image} alt="" loading="lazy" /> : <span className="ph" />}
              <span>{p.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** For time you forgot to track: pick the date, start time and length. */
function ManualEntry() {
  const { dispatch } = useStore();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [tag, setTag] = useState<FocusTag>({ area: "dsa", sheetId: "dsa" });
  if (!open)
    return (
      <div><button type="button" className="btn sm" onClick={() => setOpen(true)}>+ Add time you forgot to track</button></div>
    );
  return (
    <section className="panel">
      <h2>Add time manually</h2>
      <form
        className="stack"
        style={{ gap: 10 }}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const date = String(f.get("date"));
          const minutes = Math.round(Number(f.get("minutes")));
          const start = new Date(`${date}T${f.get("time") || "09:00"}`).getTime();
          if (!date || !(minutes > 0) || Number.isNaN(start)) {
            toast("Enter a date and a length in minutes");
            return;
          }
          dispatch({ type: "addSession", session: { ...tag, date, start, minutes, note: String(f.get("note") || "").trim() || undefined } });
          toast(`Added ${fmtMinutes(minutes)} to ${tagLabel(tag)}`);
          setOpen(false);
        }}
      >
        <TagPicker value={tag} onChange={setTag} idPrefix="fm" />
        <div className="form-grid">
          <div className="field"><label htmlFor="fm-date">Date</label><input type="date" id="fm-date" name="date" defaultValue={today()} max={today()} required /></div>
          <div className="field"><label htmlFor="fm-time">Started at</label><input type="time" id="fm-time" name="time" defaultValue="09:00" /></div>
          <div className="field"><label htmlFor="fm-min">Minutes</label><input type="number" id="fm-min" name="minutes" min={1} step={5} defaultValue={60} required /></div>
        </div>
        <div className="field"><label htmlFor="fm-note">Note (optional)</label><input type="text" id="fm-note" name="note" /></div>
        <div className="row">
          <button type="submit" className="btn primary">Add session</button>
          <button type="button" className="btn" onClick={() => setOpen(false)}>Cancel</button>
        </div>
      </form>
    </section>
  );
}
