import { Suspense, lazy, useState } from "react";
import { DiffPill, ErrorBoundary, useToast } from "../components/ui";
import { MISTAKE_LABEL, MISTAKE_TAGS, topMistakes } from "../store/analytics";
import { addDays, diffDays, fmt, today } from "../store/dates";
import { previewIntervals } from "../store/srs";
import { reviewQueue, reviewsByDate, type DueReview } from "../store/stats";
import { useStore } from "../store/store";
import type { Grade, Review, State } from "../store/types";
import { url } from "../paths";
import { getNote, noteForItem, useAllNotes } from "../notes/store";
import { openNotesPanel } from "../notes/panel";

const NoteReader = lazy(() => import("../notes/editor/NoteEditor").then((m) => ({ default: m.NoteReader })));

const GRADES: { id: Grade; label: string; hint: string }[] = [
  { id: "again", label: "Again", hint: "Forgot it" },
  { id: "hard", label: "Hard", hint: "Got there slowly" },
  { id: "good", label: "Good", hint: "Remembered" },
  { id: "easy", label: "Easy", hint: "Instant" },
];

const days = (n: number) => (n === 1 ? "1 day" : n < 60 ? `${n} days` : `${Math.round(n / 30)} mo`);

/** The stored review record behind a queue entry. */
function reviewOf(state: State, r: DueReview): Review {
  if (r.card) return r.card;
  const id = r.key.slice(r.key.indexOf(":") + 1);
  return r.key.startsWith("item:") ? state.progress[id] ?? {} : state.custom.find((c) => c.id === id) ?? {};
}

export default function Revision() {
  const { state, dispatch } = useStore();
  const t = today();
  const queue = reviewQueue(state);
  const due = queue.filter((r) => r.next <= t);
  const upcoming = queue.filter((r) => r.next > t && r.next <= addDays(t, 14));
  const doneToday = reviewsByDate(state).get(t) ?? 0;
  const mistakes = topMistakes(state);
  const [session, setSession] = useState(false);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="label">Spaced repetition</div>
          <h1>Revision queue</h1>
          <p>Write the approach from memory first, then check it against your notes. Your rating sets when it comes back: forget it and it returns tomorrow, know it cold and the gap grows.</p>
        </div>
        <div className="row">
          <span className="chip num">{doneToday} revised today</span>
          {due.length > 0 && !session && <button type="button" className="btn primary" onClick={() => setSession(true)}>Start revising ({due.length})</button>}
        </div>
      </div>

      {session && due.length > 0 ? (
        <RecallCard key={due[0].key} r={due[0]} left={due.length} onExit={() => setSession(false)} />
      ) : session ? (
        <section className="panel"><h2>All done</h2><p className="muted" style={{ margin: 0 }}>Nothing left for today.</p><div><button type="button" className="btn sm" onClick={() => setSession(false)}>Back to the queue</button></div></section>
      ) : null}

      {mistakes.length > 0 && (
        <section className="panel">
          <div className="panel-head"><h2>My top {mistakes.length === 1 ? "mistake" : `${mistakes.length} mistakes`}</h2><span className="muted small">from the labels on your problems</span></div>
          <div className="row" style={{ gap: 8 }}>
            {mistakes.map((m, i) => <span key={m.tag} className="chip"><b className="num">{i + 1}.</b> {m.label} <span className="num">×{m.count}</span></span>)}
          </div>
        </section>
      )}

      <section className="panel">
        <div className="panel-head">
          <h2>Due now</h2>
          <span className="muted small">{due.length} item{due.length === 1 ? "" : "s"}</span>
        </div>
        {due.length === 0 ? (
          <div className="empty">Nothing due. Solved problems come back after 2, 7 or 21 days depending on how they went, and flashcards from your notes join in here.</div>
        ) : (
          <div className="list">
            {due.map((r) => {
              const late = diffDays(t, r.next);
              const gaps = previewIntervals(reviewOf(state, r));
              return (
                <div className="li" key={r.key}>
                  <div style={{ minWidth: 0 }}>
                    <div className="row" style={{ gap: 8 }}>
                      {r.link ? <a href={r.link} target="_blank" rel="noreferrer">{r.title}</a> : r.sheetId ? <a href={url(`sheet/${r.sheetId}`)}>{r.title}</a> : <span>{r.title}</span>}
                      <DiffPill d={r.diff} />
                    </div>
                    <div className="sub">
                      {r.where} · {r.card ? "added" : "first done"} {fmt(r.solvedOn)} · revision {r.stage + 1}
                      {late > 0 && <span className="late"> · {late} day{late === 1 ? "" : "s"} overdue</span>}
                    </div>
                  </div>
                  <div className="row" style={{ gap: 4 }}>
                    {GRADES.map((g) => (
                      <button key={g.id} type="button" className={"btn sm grade-" + g.id} title={`${g.hint}: back in ${days(gaps[g.id])}`} onClick={() => dispatch({ type: "review", key: r.key, grade: g.id })}>{g.label}</button>
                    ))}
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

/** One review: type the approach, reveal your notes, say whether you got it, then rate it. */
function RecallCard({ r, left, onExit }: { r: DueReview; left: number; onExit: () => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const all = useAllNotes();
  const [attempt, setAttempt] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [right, setRight] = useState<boolean | null>(null);
  const review = reviewOf(state, r);
  const gaps = previewIntervals(review);
  const note = r.itemId ? noteForItem(all, r.itemId) : r.card ? getNote(r.card.noteId) : undefined;
  const quick = r.itemId ? state.progress[r.itemId]?.note : undefined;

  const rate = (grade: Grade) => {
    dispatch({ type: "review", key: r.key, grade, recalled: right ?? undefined });
    toast(`Back in ${days(gaps[grade])}`);
  };

  return (
    <section className="panel recall">
      <div className="panel-head">
        <span className="label">{r.where}</span>
        <span className="row" style={{ gap: 10 }}>
          <span className="muted small num">{left} left</span>
          <button type="button" className="btn sm" onClick={onExit}>Stop</button>
        </span>
      </div>
      <h2 className="recall-q">{r.title} <DiffPill d={r.diff} /></h2>

      {!revealed ? (
        <form className="stack" style={{ gap: 10 }} onSubmit={(e) => { e.preventDefault(); setRevealed(true); }}>
          <div className="field">
            <label htmlFor="recall-input">{r.card ? "Your answer, in one line" : "The approach, in one line"}</label>
            <input type="text" id="recall-input" autoFocus autoComplete="off" value={attempt} onChange={(e) => setAttempt(e.target.value)} placeholder={r.card ? "From memory…" : "Two pointers from both ends, move the smaller side…"} />
          </div>
          <div><button type="submit" className="btn primary">Reveal</button></div>
        </form>
      ) : (
        <>
          {attempt.trim() && <div className="recall-attempt"><span className="label">You wrote</span><div>{attempt}</div></div>}
          <div className="recall-answer">
            {r.card ? (
              <div style={{ whiteSpace: "pre-wrap" }}>{r.card.back}</div>
            ) : note ? (
              <ErrorBoundary label="Your note"><Suspense fallback={<div className="empty">Loading your notes…</div>}><NoteReader doc={note.doc} /></Suspense></ErrorBoundary>
            ) : quick ? (
              <div style={{ whiteSpace: "pre-wrap" }}>{quick}</div>
            ) : (
              <div className="muted">No notes for this yet.{r.itemId && <> <button type="button" className="link-btn" onClick={() => openNotesPanel(r.itemId!)}>Write some now</button></>}</div>
            )}
          </div>
          <div className="row">
            <span className="small muted">Did you get it right?</span>
            <div className="seg" role="group" aria-label="Did you get it right">
              <button type="button" aria-pressed={right === true} onClick={() => setRight(true)}>Yes</button>
              <button type="button" aria-pressed={right === false} onClick={() => setRight(false)}>No</button>
            </div>
          </div>
          {!r.card && (
            <div className="row" style={{ gap: 6 }}>
              <span className="small muted">What went wrong?</span>
              {MISTAKE_TAGS.map((m) => (
                <button key={m} type="button" className="tag-toggle" aria-pressed={review.mistakes?.some((x) => x.tag === m) ?? false} onClick={() => dispatch({ type: "toggleMistake", key: r.key, tag: m })}>{MISTAKE_LABEL[m]}</button>
              ))}
            </div>
          )}
          <div className="grades">
            {GRADES.map((g) => (
              <button key={g.id} type="button" className={"btn grade-" + g.id} onClick={() => rate(g.id)}>
                {g.label}<small>{days(gaps[g.id])}</small>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
