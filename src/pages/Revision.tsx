import { DiffPill, useToast } from "../components/ui";
import { addDays, diffDays, fmt, today } from "../store/dates";
import { reviewQueue, reviewsByDate, type DueReview } from "../store/stats";
import { useStore } from "../store/store";
import { url } from "../paths";

export default function Revision() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const t = today();
  const queue = reviewQueue(state);
  const due = queue.filter((r) => r.next <= t);
  const upcoming = queue.filter((r) => r.next > t && r.next <= addDays(t, 14));
  const doneToday = reviewsByDate(state).get(t) ?? 0;

  const act = (r: DueReview, result: "good" | "again") => {
    dispatch({ type: "review", key: r.key, result });
    toast(result === "again" ? "Reset. It comes back in 2 days" : "Revised. Next gap is longer");
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="label">Spaced repetition</div>
          <h1>Revision queue</h1>
          <p>Re-solve each one from a blank editor without looking at your old code. If you got stuck, mark it <b>Still shaky</b> and it comes back in 2 days.</p>
        </div>
        <div className="row">
          <span className="chip num">{doneToday} revised today</span>
        </div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2>Due now</h2>
          <span className="muted small">{due.length} item{due.length === 1 ? "" : "s"}</span>
        </div>
        {due.length === 0 ? (
          <div className="empty">Nothing due. Problems you mark as "Needed help" come back after 2, 7 and 21 days; "Shaky" ones after 7 and 21; "Clean" ones never.</div>
        ) : (
          <div className="list">
            {due.map((r) => {
              const late = diffDays(t, r.next);
              return (
                <div className="li" key={r.key}>
                  <div style={{ minWidth: 0 }}>
                    <div className="row" style={{ gap: 8 }}>
                      {r.link ? <a href={r.link} target="_blank" rel="noreferrer">{r.title}</a> : r.sheetId ? <a href={url(`sheet/${r.sheetId}`)}>{r.title}</a> : <span>{r.title}</span>}
                      <DiffPill d={r.diff} />
                    </div>
                    <div className="sub">
                      {r.where} · first done {fmt(r.solvedOn)} · revision {r.stage + 1}
                      {late > 0 && <span className="late"> · {late} day{late === 1 ? "" : "s"} overdue</span>}
                    </div>
                  </div>
                  <div className="row" style={{ gap: 6 }}>
                    <button type="button" className="btn sm" onClick={() => act(r, "again")}>Still shaky</button>
                    <button type="button" className="btn primary sm" onClick={() => act(r, "good")}>Revised</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Coming up</h2>
          <span className="muted small">next 14 days</span>
        </div>
        {upcoming.length === 0 ? (
          <div className="empty">Nothing scheduled in the next two weeks.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Date</th><th>Problem or topic</th><th>From</th></tr></thead>
              <tbody>
                {upcoming.map((r) => (
                  <tr key={r.key}>
                    <td className="num" style={{ whiteSpace: "nowrap" }}>{fmt(r.next)}</td>
                    <td>{r.title} <DiffPill d={r.diff} /></td>
                    <td className="muted">{r.where}</td>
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
