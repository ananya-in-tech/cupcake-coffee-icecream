import { useEffect, useState } from "react";
import { lookupItem } from "../data";
import { AREA_COLOR, DiffPill, useToast } from "../components/ui";
import { addDays, fmt, fmtLong, today, weekStart } from "../store/dates";
import { outputBy, weekReview } from "../store/analytics";
import { fmtMinutes, tagLabel, trackedByDate } from "../store/focus";
import { daySummaries, solvedByDate } from "../store/stats";
import { safeLink } from "../store/links";
import { useStore } from "../store/store";
import type { Confidence, StudyArea } from "../store/types";
import { url } from "../paths";

const MINUTE_AREAS: { id: StudyArea; label: string }[] = [
  { id: "dsa", label: "DSA" },
  { id: "cs", label: "CS subjects" },
  { id: "sd", label: "System design" },
  { id: "contest", label: "Contest / mock" },
];
const LEVELS = [
  { n: 1, energy: "Drained", mood: "Low" },
  { n: 2, energy: "Tired", mood: "Meh" },
  { n: 3, energy: "OK", mood: "OK" },
  { n: 4, energy: "Good", mood: "Good" },
  { n: 5, energy: "Great", mood: "Great" },
];
const TOPICS = ["Arrays", "Strings", "Hashing", "Two pointers", "Sliding window", "Binary search", "Linked list", "Stack / queue", "Recursion / backtracking", "Trees", "BST", "Heaps", "Graphs", "Dynamic programming", "Greedy", "Tries", "Bit manipulation", "Maths", "Other"];

export default function Journal() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [date, setDate] = useState(today());
  const day = state.days[date] ?? { minutes: {} };
  const solved = solvedByDate(state).get(date) ?? [];
  const summaries = daySummaries(state);
  const [note, setNote] = useState(day.note ?? "");
  // Reload the note only when switching days, so typing isn't overwritten.
  useEffect(() => setNote(state.days[date]?.note ?? ""), [date]);

  const topicsDone = Object.entries(state.progress)
    .filter(([id, p]) => p.status === "done" && p.doneOn === date && lookupItem(id)?.sheet.kind === "topics")
    .map(([id]) => lookupItem(id)!);
  const customToday = state.custom.filter((c) => c.date === date);
  const tracked = trackedByDate(state).get(date) ?? {};
  const daySessions = state.sessions.filter((s) => s.date === date).sort((a, b) => a.start - b.start);
  const totalMin = summaries.get(date)?.minutes ?? 0;

  const recent = Array.from({ length: 14 }, (_, i) => addDays(today(), -i));

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="label">Daily journal</div>
          <h1>{date === today() ? "Today" : fmtLong(date)}</h1>
          <p>Sheet problems you tick show up here automatically. Log anything else you solved (LeetCode daily, Codeforces, GfG POTD) below so it counts toward your goal.</p>
        </div>
        <div className="row">
          <button className="btn sm" type="button" onClick={() => setDate(addDays(date, -1))} aria-label="Previous day">←</button>
          <input type="date" id="j-date" value={date} max={today()} onChange={(e) => e.target.value && setDate(e.target.value > today() ? today() : e.target.value)} style={{ width: "auto" }} aria-label="Date" />
          <button className="btn sm" type="button" onClick={() => setDate(addDays(date, 1))} disabled={date >= today()} aria-label="Next day">→</button>
          {date !== today() && <button className="btn sm" type="button" onClick={() => setDate(today())}>Today</button>}
        </div>
      </div>

      <section className="panel">
        <h2>How was the day?</h2>
        <div className="mood-row">
          {(["energy", "mood"] as const).map((field) => (
            <div key={field} className="row">
              <span className="label" style={{ width: 56 }}>{field === "energy" ? "Energy" : "Mood"}</span>
              <div className="seg" role="group" aria-label={field === "energy" ? "Energy" : "Mood"}>
                {LEVELS.map((l) => (
                  <button key={l.n} type="button" aria-pressed={day[field] === l.n} onClick={() => dispatch({ type: "setDay", date, patch: { [field]: day[field] === l.n ? undefined : l.n } })}>{l[field]}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <WeeklyReview date={date} />

      <div className="grid-2">
        <div className="stack">
          <section className="panel">
            <div className="panel-head"><h2>Solved</h2><span className="num muted small">{solved.length} / {state.settings.dailyProblems}</span></div>
            {solved.length === 0 ? (
              <div className="empty">No problems logged for this day.</div>
            ) : (
              <div className="list">
                {solved.map((e) => (
                  <div className="li" key={e.key}>
                    <div style={{ minWidth: 0 }}>
                      {e.link ? <a href={e.link} target="_blank" rel="noreferrer">{e.title}</a> : <span>{e.title}</span>}
                      <div className="sub">{e.where}</div>
                    </div>
                    <div className="row" style={{ gap: 6 }}>
                      <DiffPill d={e.diff} />
                      {e.key.startsWith("custom:") && (
                        <button className="icon-btn" type="button" aria-label={`Remove ${e.title}`} onClick={() => dispatch({ type: "deleteCustom", id: e.key.slice(7) })}>×</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {topicsDone.length > 0 && (
              <>
                <div className="label">Topics finished</div>
                <div className="row" style={{ gap: 6 }}>
                  {topicsDone.map(({ item, sheet }) => <span key={item.id} className="chip">{sheet.short}: {item.title}</span>)}
                </div>
              </>
            )}
          </section>

          <section className="panel">
            <h2>Log a problem outside the sheets</h2>
            <form
              className="stack"
              style={{ gap: 10 }}
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const name = String(f.get("name")).trim();
                if (!name) return;
                const link = String(f.get("link") || "").trim();
                dispatch({
                  type: "addCustom",
                  problem: {
                    date,
                    name,
                    link: safeLink(link),
                    platform: String(f.get("platform")),
                    topic: String(f.get("topic")),
                    diff: f.get("diff") as "E" | "M" | "H",
                    conf: Number(f.get("conf")) as Confidence,
                  },
                });
                (e.currentTarget.elements.namedItem("name") as HTMLInputElement).value = "";
                (e.currentTarget.elements.namedItem("link") as HTMLInputElement).value = "";
                toast("Problem logged");
              }}
            >
              <div className="form-grid">
                <div className="field" style={{ gridColumn: "span 2" }}><label htmlFor="cp-name">Problem</label><input type="text" id="cp-name" name="name" placeholder="LC 207 · Course Schedule" required /></div>
                <div className="field"><label htmlFor="cp-plat">Platform</label><select id="cp-plat" name="platform"><option>LeetCode</option><option>GeeksforGeeks</option><option>Codeforces</option><option>CodeChef</option><option>InterviewBit</option><option>Other</option></select></div>
              </div>
              <div className="form-grid">
                <div className="field"><label htmlFor="cp-topic">Topic</label><select id="cp-topic" name="topic">{TOPICS.map((t) => <option key={t}>{t}</option>)}</select></div>
                <div className="field"><label htmlFor="cp-diff">Difficulty</label><select id="cp-diff" name="diff" defaultValue="M"><option value="E">Easy</option><option value="M">Medium</option><option value="H">Hard</option></select></div>
                <div className="field"><label htmlFor="cp-conf">How did it go?</label><select id="cp-conf" name="conf" defaultValue="2"><option value="1">Needed help</option><option value="2">Shaky</option><option value="3">Clean</option></select></div>
              </div>
              <div className="field"><label htmlFor="cp-link">Link (optional)</label><input type="url" id="cp-link" name="link" placeholder="https://leetcode.com/problems/…" /></div>
              <div><button className="btn primary" type="submit">Add problem</button></div>
            </form>
            {customToday.length > 0 && <div className="muted small">{customToday.length} logged here for this day; they also appear in the revision queue.</div>}
          </section>
        </div>

        <div className="stack">
          <section className="panel">
            <div className="panel-head"><h2>Time spent</h2><span className="num muted small">{fmtMinutes(totalMin)} total</span></div>
            {daySessions.length > 0 ? (
              <div className="list">
                {daySessions.map((s) => (
                  <div className="li" key={s.id}>
                    <div className="row" style={{ gap: 8, flexWrap: "nowrap", minWidth: 0 }}>
                      <span className="sw" style={{ background: AREA_COLOR[s.area] }} />
                      <span style={{ minWidth: 0 }}>{tagLabel(s)}</span>
                    </div>
                    <span className="num small">{fmtMinutes(s.minutes)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="small muted">No timer sessions this day. Use the <a href={url("focus")}>Focus timer</a> to track time by topic, or type untracked minutes below.</div>
            )}
            <div className="label">Untracked time (minutes)</div>
            <div className="form-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
              {MINUTE_AREAS.map((a) => (
                <div className="field" key={a.id}>
                  <label htmlFor={"min-" + a.id}>
                    <span className="sw" style={{ background: AREA_COLOR[a.id], marginRight: 6 }} />
                    {a.label}
                    {tracked[a.id] ? <span className="num"> · {fmtMinutes(tracked[a.id]!)} tracked</span> : null}
                  </label>
                  <input
                    type="number"
                    id={"min-" + a.id}
                    min={0}
                    step={15}
                    placeholder="0"
                    value={day.minutes[a.id] ?? ""}
                    onChange={(e) => dispatch({ type: "setDay", date, patch: { minutes: { ...day.minutes, [a.id]: e.target.value === "" ? undefined : Math.max(0, Number(e.target.value)) } } })}
                  />
                </div>
              ))}
            </div>
            <div className="field">
              <label htmlFor="j-note">Notes: what you learned, what tripped you up</label>
              <textarea
                id="j-note"
                rows={5}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                onBlur={() => note !== (day.note ?? "") && dispatch({ type: "setDay", date, patch: { note } })}
                placeholder="Reread these the week before your interview."
              />
            </div>
          </section>

          <section className="panel">
            <h2>Last 14 days</h2>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Day</th><th className="num">Solved</th><th className="num">Topics</th><th className="num">Revised</th><th className="num">Time</th></tr></thead>
                <tbody>
                  {recent.map((d) => {
                    const s = summaries.get(d);
                    const hit = (s?.solved ?? 0) >= state.settings.dailyProblems;
                    return (
                      <tr key={d} onClick={() => setDate(d)} style={{ cursor: "pointer", background: d === date ? "var(--accent-soft)" : undefined }}>
                        <td style={{ whiteSpace: "nowrap" }}>{fmt(d, { weekday: "short", day: "numeric", month: "short" })}</td>
                        <td className="num" style={{ color: hit ? "var(--good)" : undefined, fontWeight: hit ? 600 : undefined }}>{s?.solved ?? 0}</td>
                        <td className="num">{s?.topics ?? 0}</td>
                        <td className="num">{s?.reviews ?? 0}</td>
                        <td className="num">{s?.minutes ? fmtMinutes(s.minutes) : "–"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

/** The week containing `date`, filled in from what you logged, and how energy and mood line up with output. */
function WeeklyReview({ date }: { date: string }) {
  const { state } = useStore();
  const [from, setFrom] = useState(weekStart(date));
  useEffect(() => setFrom(weekStart(date)), [date]);
  const w = weekReview(state, from);
  const levels = (["energy", "mood"] as const).map((f) => ({ f, rows: outputBy(state, f).filter((r) => r.days > 0) }));
  const logged = levels.some((l) => l.rows.length >= 2);
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Weekly review</h2>
        <div className="row" style={{ gap: 6 }}>
          <button className="btn sm" type="button" aria-label="Previous week" onClick={() => setFrom(addDays(from, -7))}>←</button>
          <span className="small muted num">{fmt(w.from)} to {fmt(w.to)}</span>
          <button className="btn sm" type="button" aria-label="Next week" disabled={addDays(from, 7) > today()} onClick={() => setFrom(addDays(from, 7))}>→</button>
        </div>
      </div>
      <div className="week-stats">
        <div><b className="num">{w.solved}</b><span>solved</span></div>
        <div><b className="num">{w.topics}</b><span>topics</span></div>
        <div><b className="num">{w.reviews}</b><span>revisions</span></div>
        <div><b className="num">{fmtMinutes(w.minutes)}</b><span>focused</span></div>
        <div><b className="num">{w.notes}</b><span>notes</span></div>
        <div><b className="num">{w.activeDays}/7</b><span>active days</span></div>
        {w.energy !== null && <div><b className="num">{w.energy.toFixed(1)}</b><span>avg energy</span></div>}
        {w.mood !== null && <div><b className="num">{w.mood.toFixed(1)}</b><span>avg mood</span></div>}
      </div>
      <div className="grid-3">
        <div>
          <div className="label">Wins</div>
          {w.wins.length ? <ul className="plain">{w.wins.map((x) => <li key={x}>{x}</li>)}</ul> : <div className="muted small">Nothing logged yet this week.</div>}
        </div>
        <div>
          <div className="label">Weak spots</div>
          {w.weakSpots.length ? <ul className="plain">{w.weakSpots.map((x) => <li key={x}>{x}</li>)}</ul> : <div className="muted small">No patterns are fading.</div>}
        </div>
        <div>
          <div className="label">Top mistakes</div>
          {w.mistakes.length ? <ul className="plain">{w.mistakes.map((m) => <li key={m.tag}>{m.label} <span className="num muted">×{m.count}</span></li>)}</ul> : <div className="muted small">No mistakes labelled this week.</div>}
        </div>
      </div>
      {logged && (
        <>
          <div className="label">Energy and mood against what you got done</div>
          <div className="table-wrap">
            <table>
              <thead><tr><th></th><th className="num">Days</th><th className="num">Solved a day</th><th className="num">Time a day</th></tr></thead>
              <tbody>
                {levels.flatMap(({ f, rows }) => rows.map((r) => (
                  <tr key={f + r.level}>
                    <td>{f === "energy" ? "Energy" : "Mood"}: {LEVELS[r.level - 1][f]}</td>
                    <td className="num">{r.days}</td>
                    <td className="num">{r.solved.toFixed(1)}</td>
                    <td className="num">{fmtMinutes(r.minutes)}</td>
                  </tr>
                )))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
