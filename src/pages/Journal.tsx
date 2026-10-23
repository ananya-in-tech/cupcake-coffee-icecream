import { useEffect, useState } from "react";
import { lookupItem } from "../data";
import { AREA_COLOR, DiffPill, useToast } from "../components/ui";
import { addDays, fmt, fmtLong, today } from "../store/dates";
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
