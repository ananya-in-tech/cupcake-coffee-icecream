import { Heatmap, Meter, Ring } from "../components/ui";
import { dailyTargets, nextSteps, patternStats, readiness, topMistakes, type PatternStat } from "../store/analytics";
import { fmt, today } from "../store/dates";
import { daySummaries, streaks } from "../store/stats";
import { useStore } from "../store/store";
import { url } from "../paths";

const pct = (n: number) => Math.round(n * 100);

/** Colour of a pattern's cell, from how well you remember it. */
function memoryColor(p: PatternStat) {
  if (p.retention === null) return "var(--h0)";
  if (p.retention >= 0.9) return "var(--good)";
  if (p.retention >= 0.75) return "var(--warn)";
  return "var(--bad)";
}

export default function Analytics() {
  const { state } = useStore();
  const t = today();
  const ready = readiness(state);
  const targets = dailyTargets(state);
  const patterns = patternStats(state);
  const steps = nextSteps(patterns);
  const summaries = daySummaries(state);
  const s = streaks(state, summaries);
  const mistakes = topMistakes(state);
  const target = state.settings.targetDate;
  const passed = target < t;

  const level = (d: string) => {
    const n = summaries.get(d);
    if (!n) return 0;
    const score = n.solved * 2 + n.topics + n.reviews + n.notes + n.contests * 2 + n.minutes / 30;
    return score === 0 ? 0 : score < 2 ? 1 : score < 5 ? 2 : score < 9 ? 3 : 4;
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="label">How ready are you?</div>
          <h1>Analytics</h1>
          <p>What you've covered, what you still remember, and what each remaining day needs.</p>
        </div>
        <div style={{ textAlign: "right" }}>
          <div className="num" style={{ fontSize: 30, fontWeight: 600, lineHeight: 1 }}>{targets.daysLeft}</div>
          <div className="small">{passed ? <>your date has passed. <a href={url("settings")}>Update it</a></> : `days to your interview · ${fmt(target, { month: "short", day: "numeric", year: "numeric" })}`}</div>
        </div>
      </div>

      <div className="grid-2">
        <section className="panel">
          <h2>Readiness</h2>
          <div className="row" style={{ gap: 22, flexWrap: "nowrap" }}>
            <Ring value={ready.score} total={100} color="var(--accent)" size={120} label={String(ready.score)} />
            <div className="bars" style={{ flex: 1, minWidth: 0 }}>
              <div className="bar"><span title="Share of the sheets finished, weighted towards DSA">Coverage</span><Meter value={ready.coverage} total={1} color="var(--t-dsa)" /><span className="num">{pct(ready.coverage)}%</span></div>
              <div className="bar"><span title="Estimated memory of what you've finished">Memory</span><Meter value={ready.memory} total={1} color="var(--t-cs)" /><span className="num">{pct(ready.memory)}%</span></div>
              <div className="bar"><span title="Days you studied in the last two weeks">Consistency</span><Meter value={ready.consistency} total={1} color="var(--t-sd)" /><span className="num">{pct(ready.consistency)}%</span></div>
            </div>
          </div>
          <div className="muted small">Half is coverage, 30% is how much of that you still remember, and 20% is consistency. It's a guide to where you stand, not a prediction of an interview.</div>
        </section>

        <section className="panel">
          <h2>Each day until then</h2>
          {targets.daysLeft === 0 ? (
            <div className="empty">Set an interview date in <a href={url("settings")}>Settings</a> to work out daily targets.</div>
          ) : (
            <div className="strip targets">
              <div className="stat"><span className="label">Problems</span><span className="v">{targets.problemsPerDay}</span><span className="s">{targets.problemsLeft} left</span></div>
              <div className="stat"><span className="label">Topics</span><span className="v">{targets.topicsPerDay}</span><span className="s">{targets.topicsLeft} left</span></div>
              <div className="stat"><span className="label">Revisions</span><span className="v">{targets.revisionsPerDay}</span><span className="s">{targets.revisionsDue} due by then</span></div>
            </div>
          )}
          {targets.problemsPerDay > state.settings.dailyProblems && targets.daysLeft > 0 && (
            <div className="small" style={{ color: "var(--warn)" }}>That's more than your goal of {state.settings.dailyProblems} a day. Raise the goal, or pick the patterns that matter most.</div>
          )}
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2>Patterns</h2>
          <span className="legend"><i style={{ background: "var(--good)" }} /> remembered <i style={{ background: "var(--warn)" }} /> fading <i style={{ background: "var(--bad)" }} /> weak <i style={{ background: "var(--h0)" }} /> not started</span>
        </div>
        <div className="pattern-grid">
          {patterns.map((p) => (
            <a key={p.title} className={"pattern" + (p.weak ? " weak" : "")} href={url("sheet/dsa")} title={p.advice}>
              <i style={{ background: memoryColor(p) }} />
              <b>{p.title}</b>
              <span className="num small">{p.solved}/{p.total}{p.retention !== null ? ` · ${pct(p.retention)}%` : ""}</span>
              {p.weak && <span className="small" style={{ color: "var(--bad)" }}>Weak</span>}
            </a>
          ))}
        </div>
        {steps.length > 0 && (
          <>
            <div className="label">What to do next</div>
            <ol className="next-steps">{steps.map((x) => <li key={x}>{x}</li>)}</ol>
          </>
        )}
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Activity</h2>
          <span className="legend">less <i style={{ background: "var(--h0)" }} /><i style={{ background: "var(--h1)" }} /><i style={{ background: "var(--h2)" }} /><i style={{ background: "var(--h3)" }} /><i style={{ background: "var(--h4)" }} /> more</span>
        </div>
        <Heatmap
          level={level}
          title={(d) => {
            const n = summaries.get(d);
            return n ? `${fmt(d)}: ${n.solved} solved, ${n.topics} topics, ${n.reviews} revisions, ${n.notes} notes${n.minutes ? `, ${n.minutes} min` : ""}` : `${fmt(d)}: nothing logged`;
          }}
        />
        <div className="row" style={{ gap: 28 }}>
          <div><div className="label">Current streak</div><div className="num" style={{ fontSize: 22, fontWeight: 600 }}>{s.active.current} day{s.active.current === 1 ? "" : "s"}</div></div>
          <div><div className="label">Longest streak</div><div className="num" style={{ fontSize: 22, fontWeight: 600 }}>{s.active.best} day{s.active.best === 1 ? "" : "s"}</div></div>
          <div><div className="label">Goal streak</div><div className="num" style={{ fontSize: 22, fontWeight: 600 }}>{s.goal.current} day{s.goal.current === 1 ? "" : "s"}</div></div>
        </div>
        <div className="muted small">Counts problems and topics on every sheet, revisions, notes, contests and focus time.</div>
      </section>

      {mistakes.length > 0 && (
        <section className="panel">
          <h2>My top {mistakes.length === 1 ? "mistake" : `${mistakes.length} mistakes`}</h2>
          <div className="bars">
            {mistakes.map((m) => (
              <div className="bar cat-bar" key={m.tag}><span>{m.label}</span><Meter value={m.count} total={mistakes[0].count} color="var(--bad)" /><span className="num">{m.count}</span></div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
