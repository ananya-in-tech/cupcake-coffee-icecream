import { useState } from "react";
import { LineChart, useToast } from "../components/ui";
import { addDays, fmt, today, weekStart } from "../store/dates";
import { weekContests } from "../store/stats";
import { useStore } from "../store/store";
import type { Contest } from "../store/types";

const PLATFORMS = ["LeetCode", "Codeforces", "CodeChef", "AtCoder", "GeeksforGeeks", "Other"];

export default function Contests() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [platform, setPlatform] = useState("LeetCode");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const { weeklyContests } = state.settings;
  const sorted = [...state.contests].sort((a, b) => b.date.localeCompare(a.date));
  const thisWeek = weekContests(state);

  // Last 12 weeks: did you hit the weekly contest goal?
  const weeks = Array.from({ length: 12 }, (_, i) => {
    const ws = addDays(weekStart(), (i - 11) * 7);
    return { ws, n: weekContests(state, ws).length };
  });
  const hitWeeks = weeks.filter((w) => w.n >= weeklyContests).length;

  const rated = state.contests.filter((c) => c.platform === platform && typeof c.rating === "number").sort((a, b) => a.date.localeCompare(b.date));
  const platformsUsed = [...new Set(state.contests.map((c) => c.platform))];
  const avgSolve = state.contests.length ? state.contests.reduce((a, c) => a + (c.total ? c.solved / c.total : 0), 0) / state.contests.length : 0;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="label">Weekly goal: {weeklyContests} contest{weeklyContests === 1 ? "" : "s"}</div>
          <h1>Contests</h1>
          <p>Contests train the thing interviews test: solving unseen problems under a clock. Upsolve at least one problem you couldn't finish within 24 hours.</p>
        </div>
      </div>

      <section className="strip">
        <div className={"stat" + (thisWeek.length >= weeklyContests ? " hit" : "")}>
          <span className="label">This week</span>
          <span className="v">{thisWeek.length}<small> / {weeklyContests}</small></span>
        </div>
        <div className="stat">
          <span className="label">Goal hit</span>
          <span className="v">{hitWeeks}<small> / 12 weeks</small></span>
          <div className="row" style={{ gap: 3, marginTop: 6 }}>
            {weeks.map((w) => (
              <span key={w.ws} title={`Week of ${fmt(w.ws)}: ${w.n}`} style={{ width: 12, height: 12, borderRadius: 3, background: w.n >= weeklyContests ? "var(--good)" : w.n ? "var(--h2)" : "var(--h0)" }} />
            ))}
          </div>
        </div>
        <div className="stat">
          <span className="label">Contests logged</span>
          <span className="v">{state.contests.length}</span>
        </div>
        <div className="stat">
          <span className="label">Average solved</span>
          <span className="v">{Math.round(avgSolve * 100)}<small>%</small></span>
        </div>
      </section>

      <div className="grid-2">
        <section className="panel">
          <h2>Log a contest</h2>
          <form
            className="stack"
            style={{ gap: 12 }}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const num = (k: string) => (f.get(k) === "" || f.get(k) === null ? undefined : Number(f.get(k)));
              const solved = num("solved") ?? 0;
              const total = num("total") ?? 4;
              if (solved > total) {
                toast("Solved can't be more than the total number of problems");
                return;
              }
              const c: Omit<Contest, "id"> = {
                date: String(f.get("date")),
                platform: String(f.get("platform")),
                name: String(f.get("name")).trim() || "Contest",
                solved,
                total,
                rank: num("rank"),
                rating: num("rating"),
                upsolved: num("upsolved"),
                note: String(f.get("note") || "").trim() || undefined,
              };
              dispatch({ type: "addContest", contest: c });
              e.currentTarget.reset();
              toast("Contest logged");
            }}
          >
            <div className="form-grid">
              <div className="field"><label htmlFor="c-date">Date</label><input type="date" id="c-date" name="date" defaultValue={today()} max={today()} required /></div>
              <div className="field"><label htmlFor="c-plat">Platform</label><select id="c-plat" name="platform" defaultValue="LeetCode">{PLATFORMS.map((p) => <option key={p}>{p}</option>)}</select></div>
              <div className="field" style={{ gridColumn: "span 2" }}><label htmlFor="c-name">Contest</label><input type="text" id="c-name" name="name" placeholder="Weekly Contest 470" /></div>
            </div>
            <div className="form-grid">
              <div className="field"><label htmlFor="c-solved">Solved</label><input type="number" id="c-solved" name="solved" min={0} defaultValue={0} required /></div>
              <div className="field"><label htmlFor="c-total">Out of</label><input type="number" id="c-total" name="total" min={1} defaultValue={4} required /></div>
              <div className="field"><label htmlFor="c-rank">Rank</label><input type="number" id="c-rank" name="rank" min={1} placeholder="optional" /></div>
              <div className="field"><label htmlFor="c-rating">Rating after</label><input type="number" id="c-rating" name="rating" placeholder="optional" /></div>
              <div className="field"><label htmlFor="c-up">Upsolved</label><input type="number" id="c-up" name="upsolved" min={0} placeholder="later" /></div>
            </div>
            <div className="field"><label htmlFor="c-note">What went wrong or right</label><textarea id="c-note" name="note" placeholder="Q3 was a sliding window; I spent 30 min on a DP idea first." /></div>
            <div><button className="btn primary" type="submit">Log contest</button></div>
          </form>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Rating</h2>
            <select id="rating-platform" value={platform} onChange={(e) => setPlatform(e.target.value)} style={{ width: "auto" }} aria-label="Platform">
              {(platformsUsed.length ? platformsUsed : PLATFORMS).map((p) => <option key={p}>{p}</option>)}
            </select>
          </div>
          {rated.length >= 2 ? (
            <>
              <LineChart points={rated.map((c) => ({ x: c.date, y: c.rating! }))} label={`${platform} rating`} />
              <div className="small muted num">
                {rated[rated.length - 1].rating} now · {rated[rated.length - 1].rating! - rated[0].rating! >= 0 ? "+" : ""}{rated[rated.length - 1].rating! - rated[0].rating!} since {fmt(rated[0].date)}
              </div>
            </>
          ) : (
            <div className="empty">Log at least two {platform} contests with your rating to see the trend.</div>
          )}
        </section>
      </div>

      <section className="panel">
        <div className="panel-head"><h2>History</h2><span className="muted small">{sorted.length} contests</span></div>
        {sorted.length === 0 ? (
          <div className="empty">No contests yet. LeetCode Weekly runs every Sunday morning (India time) and Biweekly every other Saturday evening.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Date</th><th>Contest</th><th className="num">Solved</th><th className="num">Rank</th><th className="num">Rating</th><th className="num">Upsolved</th><th></th></tr>
              </thead>
              <tbody>
                {sorted.map((c) => (
                  <tr key={c.id}>
                    <td className="num" style={{ whiteSpace: "nowrap" }}>{fmt(c.date)}</td>
                    <td>
                      <div>{c.name}</div>
                      <div className="small muted">{c.platform}{c.note ? ` · ${c.note}` : ""}</div>
                    </td>
                    <td className="num">{c.solved}/{c.total}</td>
                    <td className="num">{c.rank ?? "–"}</td>
                    <td className="num">{c.rating ?? "–"}</td>
                    <td className="num">
                      <input
                        type="number"
                        id={"up-" + c.id}
                        min={0}
                        max={c.total - c.solved}
                        value={c.upsolved ?? ""}
                        placeholder="0"
                        aria-label={`Upsolved for ${c.name}`}
                        style={{ width: 64, textAlign: "right" }}
                        onChange={(e) => dispatch({ type: "updateContest", contest: { ...c, upsolved: e.target.value === "" ? undefined : Number(e.target.value) } })}
                      />
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {confirmId === c.id ? (
                        <span className="row" style={{ gap: 4, flexWrap: "nowrap" }}>
                          <button className="btn danger sm" type="button" onClick={() => { dispatch({ type: "deleteContest", id: c.id }); setConfirmId(null); }}>Delete</button>
                          <button className="btn sm" type="button" onClick={() => setConfirmId(null)}>Keep</button>
                        </span>
                      ) : (
                        <button className="icon-btn" type="button" aria-label={`Delete ${c.name}`} onClick={() => setConfirmId(c.id)}>×</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
