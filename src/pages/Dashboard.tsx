import { AREAS, SHEETS, sheetById } from "../data";
import { AREA_COLOR, DayBars, DiffPill, Heatmap, Meter, Ring } from "../components/ui";
import { addDays, diffDays, fmt, fmtLong, today, weekStart } from "../store/dates";
import { fmtMinutes, tagLabel, totalsByCategory } from "../store/focus";
import { daySummaries, reviewQueue, sheetProgress, solvedByDate, streaks, weekContests } from "../store/stats";
import { useStore } from "../store/store";
import { url } from "../paths";

export default function Dashboard() {
  const { state } = useStore();
  const { settings } = state;
  const t = today();
  const summaries = daySummaries(state);
  const solved = solvedByDate(state);
  const s = streaks(state, summaries);
  const todaySolved = solved.get(t) ?? [];
  const goal = settings.dailyProblems;
  const contestsThisWeek = weekContests(state);
  const due = reviewQueue(state).filter((r) => r.next <= t);
  const daysLeft = diffDays(settings.targetDate, t);
  const totalSolved = [...solved.values()].reduce((a, l) => a + l.length, 0);

  const ws = weekStart();
  let weekSolved = 0;
  for (let d = ws; d <= t; d = addDays(d, 1)) weekSolved += solved.get(d)?.length ?? 0;
  const weekDaysSoFar = diffDays(t, ws) + 1;
  const weekFocus = totalsByCategory(state.sessions, ws);

  const yesterday = summaries.get(addDays(t, -1));
  const missedYesterday = totalSolved > 0 && (yesterday?.solved ?? 0) < goal && !s.goalDays.has(t);

  const last28 = Array.from({ length: 28 }, (_, i) => {
    const date = addDays(t, i - 27);
    return { date, value: solved.get(date)?.length ?? 0 };
  });

  const level = (d: string) => {
    const n = summaries.get(d);
    if (!n) return 0;
    if (n.solved >= goal + 2) return 4;
    if (n.solved >= goal) return 3;
    if (n.solved > 0) return 2;
    return n.topics + n.reviews + n.minutes + n.contests > 0 ? 1 : 0;
  };

  // Projected finish for the DSA problems at your recent pace (up to 4 weeks, from your start date).
  const dsa = sheetById("dsa")!;
  const dsaP = sheetProgress(dsa, state);
  const dsaProblems = dsa.items.filter((it) => it.diff);
  const paceDays = Math.min(28, Math.max(1, diffDays(t, settings.startDate) + 1));
  const from = addDays(t, -(paceDays - 1));
  const recentDone = dsaProblems.filter((it) => {
    const p = state.progress[it.id];
    return p?.status === "done" && p.doneOn && p.doneOn >= from;
  }).length;
  const pace = recentDone / paceDays;
  const remaining = dsaProblems.filter((it) => state.progress[it.id]?.status !== "done").length;
  const eta = paceDays >= 7 && pace > 0 ? addDays(t, Math.ceil(remaining / pace)) : null;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="label">{fmtLong(t)}</div>
          <h1>{settings.name ? `Keep going, ${settings.name}.` : "Today's prep"}</h1>
        </div>
        <div style={{ textAlign: "right" }}>
          <div className="num" style={{ fontSize: 30, fontWeight: 600, lineHeight: 1 }}>{Math.max(daysLeft, 0)}</div>
          <div className="muted small">{daysLeft >= 0 ? `days to target · ${fmt(settings.targetDate, { month: "short", day: "numeric", year: "numeric" })}` : "target date has passed. Update it in Settings"}</div>
        </div>
      </div>

      {totalSolved === 0 ? (
        <div className="banner ok">
          Start with <a href={url("sheet/dsa")}>the DSA basics</a>. Tick a problem when you solve it and it counts toward today's goal of {goal}. Log contests on the <a href={url("contests")}>Contests</a> page.
        </div>
      ) : s.goalDays.has(t) ? (
        <div className="banner ok">Daily goal done: {todaySolved.length} problems today. Anything more is a bonus; clearing due revisions is the best use of extra time.</div>
      ) : missedYesterday ? (
        <div className="banner">You missed your goal yesterday. Don't miss twice: {goal - todaySolved.length} more problem{goal - todaySolved.length === 1 ? "" : "s"} today puts you back on track.</div>
      ) : null}

      <section className="strip" aria-label="Today">
        <div className={"stat" + (todaySolved.length >= goal ? " hit" : "")}>
          <span className="label">Solved today</span>
          <span className="v">{todaySolved.length}<small> / {goal}</small></span>
          <Meter value={todaySolved.length} total={goal} color="var(--good)" />
        </div>
        <div className={"stat" + (contestsThisWeek.length >= settings.weeklyContests ? " hit" : "")}>
          <span className="label">Contests this week</span>
          <span className="v">{contestsThisWeek.length}<small> / {settings.weeklyContests}</small></span>
          <span className="s">{contestsThisWeek.length >= settings.weeklyContests ? "Weekly contest done" : <a href={url("contests")}>Log a contest</a>}</span>
        </div>
        <div className="stat">
          <span className="label">Goal streak</span>
          <span className="v">{s.goal.current}<small> day{s.goal.current === 1 ? "" : "s"}</small></span>
          <span className="s">Best {s.goal.best} · active {s.active.current} day{s.active.current === 1 ? "" : "s"} running</span>
        </div>
        <div className={"stat"}>
          <span className="label">Revisions due</span>
          <span className="v" style={due.length ? { color: "var(--bad)" } : undefined}>{due.length}</span>
          <span className="s">{due.length ? <a href={url("revise")}>Revise now</a> : "All caught up"}</span>
        </div>
      </section>

      <div className="grid-2">
        <div className="stack">
          <section className="panel">
            <div className="panel-head">
              <h2>Last 4 weeks</h2>
              <span className="muted small">{weekSolved} solved this week · {(weekSolved / weekDaysSoFar).toFixed(1)}/day · green bars hit the goal</span>
            </div>
            <DayBars data={last28} goal={goal} />
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>Your year</h2>
              <span className="legend">less <i style={{ background: "var(--h0)" }} /><i style={{ background: "var(--h1)" }} /><i style={{ background: "var(--h2)" }} /><i style={{ background: "var(--h3)" }} /><i style={{ background: "var(--h4)" }} /> more</span>
            </div>
            <Heatmap
              level={level}
              title={(d) => {
                const n = summaries.get(d);
                return n ? `${fmt(d)}: ${n.solved} solved, ${n.topics} topics, ${n.reviews} revisions${n.minutes ? `, ${n.minutes} min` : ""}` : `${fmt(d)}: nothing logged`;
              }}
            />
            <div className="muted small">Darkest squares are days you beat your goal by 2+. Lightest are days with study but no problems.</div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>Solved today</h2>
              <a className="btn sm" href={url("journal")}>Open journal</a>
            </div>
            {todaySolved.length === 0 ? (
              <div className="empty">Nothing yet. {dsaP.next ? <>Next up in DSA: <a href={url("sheet/dsa")}>{dsaP.next.title}</a></> : null}</div>
            ) : (
              <div className="list">
                {todaySolved.map((e) => (
                  <div className="li" key={e.key}>
                    <div>
                      <div>{e.title}</div>
                      <div className="sub">{e.where}</div>
                    </div>
                    <DiffPill d={e.diff} />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="stack">
          <section className="panel">
            <div className="panel-head">
              <h2>Focus time</h2>
              <a className="btn sm" href={url("focus")}>{state.timer ? "● Timer running" : "⏱ Start focus"}</a>
            </div>
            <div className="row" style={{ gap: 28 }}>
              <div><div className="label">Today</div><div className="num" style={{ fontSize: 22, fontWeight: 600 }}>{fmtMinutes(summaries.get(t)?.minutes ?? 0)}</div></div>
              <div><div className="label">This week</div><div className="num" style={{ fontSize: 22, fontWeight: 600 }}>{fmtMinutes(weekFocus.reduce((a, c) => a + c.minutes, 0))}</div></div>
            </div>
            {weekFocus.length > 0 ? (
              <div className="bars">
                {weekFocus.slice(0, 4).map((c) => (
                  <div className="bar cat-bar" key={c.key}>
                    <span title={tagLabel(c.tag, true)}>{tagLabel(c.tag)}</span>
                    <Meter value={c.minutes} total={weekFocus[0].minutes} color={AREA_COLOR[c.tag.area]} />
                    <span className="num">{fmtMinutes(c.minutes)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="small muted">Track study time by topic with the focus timer. The top topics this week show up here.</div>
            )}
          </section>

          <section className="panel">
            <div className="panel-head"><h2>Coverage</h2></div>
            <div className="bars">
              {AREAS.map((a) => {
                const ss = SHEETS.filter((x) => x.area === a.id);
                const ps = ss.map((x) => sheetProgress(x, state));
                const done = ps.reduce((acc, p) => acc + p.done, 0);
                const total = ps.reduce((acc, p) => acc + p.total, 0);
                return (
                  <div className="bar" key={a.id}>
                    <span>{a.label}</span>
                    <Meter value={done} total={total} color={AREA_COLOR[a.id]} />
                    <span className="num">{done}/{total}</span>
                  </div>
                );
              })}
            </div>
            {remaining > 0 && !eta && (
              <div className="small muted">
                At {settings.dailyProblems} problems a day, the {remaining} DSA problems left take about {Math.ceil(remaining / settings.dailyProblems)} days. A projection from your real pace appears after your first week.
              </div>
            )}
            {eta && remaining > 0 && (
              <div className="small muted">
                At your recent pace of {pace.toFixed(1)} DSA problems a day you'll finish them around <b className="num" style={{ color: "var(--ink)" }}>{fmt(eta, { month: "short", day: "numeric", year: "numeric" })}</b>
                {eta > settings.targetDate ? <span className="late"> · after your target date</span> : <span style={{ color: "var(--good)" }}> · before your target date</span>}.
              </div>
            )}
          </section>

          {SHEETS.map((sheet) => {
            const p = sheetProgress(sheet, state);
            const color = AREA_COLOR[sheet.area];
            return (
              <a key={sheet.id} className="panel sheet-card" href={url(`sheet/${sheet.id}`)} style={{ "--c": color } as React.CSSProperties}>
                <div className="top">
                  <Ring value={p.done} total={p.total} color={color} />
                  <div style={{ minWidth: 0 }}>
                    <h3>{sheet.title}</h3>
                    <div className="muted small num">{p.done} of {p.total} {sheet.kind === "problems" ? "problems" : "topics"}{p.learning ? ` · ${p.learning} in progress` : ""}</div>
                  </div>
                </div>
                {p.next && <div className="next">Next: {p.next.title}</div>}
              </a>
            );
          })}
        </div>
      </div>
    </div>
  );
}
