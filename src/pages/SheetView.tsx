import { memo, useEffect, useMemo, useRef, useState } from "react";
import { itemLinks, sectionLinks, type Item, type Sheet } from "../data";
import { AREA_COLOR, DiffPill, Meter, useToast } from "../components/ui";
import { fmt, today } from "../store/dates";
import { fmtMinutes, sheetCategoryMinutes } from "../store/focus";
import { sheetProgress } from "../store/stats";
import { safeLink } from "../store/links";
import { useStore, type Action } from "../store/store";
import type { Confidence, ItemProgress, Status } from "../store/types";
import { url } from "../paths";
import { navigate } from "../router";
import { MISTAKE_LABEL, MISTAKE_TAGS } from "../store/analytics";
import { openNotesPanel } from "../notes/panel";
import { liveNotes, useAllNotes } from "../notes/store";
import { openTopicNotes } from "../notes/topic";

type StatusFilter = "all" | "todo" | "learning" | "done" | "starred";
const NEXT_STATUS: Record<Status, Status> = { todo: "learning", learning: "done", done: "todo" };
const STATUS_LABEL: Record<Status, string> = { todo: "Not started", learning: "Learning", done: "Done" };
const CONF_LABEL: Record<Confidence, string> = { 1: "Needed help", 2: "Shaky", 3: "Clean" };

export default function SheetView({ sheet }: { sheet: Sheet }) {
  const { state, dispatch } = useStore();
  const p = sheetProgress(sheet, state);
  const color = AREA_COLOR[sheet.area];
  const allNotes = useAllNotes();
  const noted = useMemo(() => new Set(liveNotes(allNotes).flatMap((n) => (n.itemId ? [n.itemId] : []))), [allNotes]);
  const listRef = useRef<HTMLDivElement>(null);
  useRowKeys(listRef, sheet, state.progress, dispatch);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [diff, setDiff] = useState<"all" | "E" | "M" | "H">("all");
  const firstOpen = p.sections.find((s) => s.done < s.total)?.title ?? p.sections[0]?.title;
  const [open, setOpen] = useState<Set<string>>(() => new Set(firstOpen ? [firstOpen] : []));

  const q = query.trim().toLowerCase();
  const filtering = q !== "" || status !== "all" || diff !== "all";
  const match = useMemo(
    () => (it: Item) => {
      const pr = state.progress[it.id];
      const st = pr?.status ?? "todo";
      if (q && !(it.title.toLowerCase().includes(q) || it.group.toLowerCase().includes(q) || pr?.note?.toLowerCase().includes(q))) return false;
      if (diff !== "all" && it.diff !== diff) return false;
      if (status === "starred") return !!pr?.starred;
      if (status !== "all" && st !== status) return false;
      return true;
    },
    [q, diff, status, state.progress]
  );

  const solvedToday = sheet.items.filter((it) => state.progress[it.id]?.doneOn === today() && state.progress[it.id]?.status === "done").length;
  // Time is tagged by section, or by group when the sheet has a single section.
  const bySection = sheet.sections.length > 1;
  const catMinutes = sheetCategoryMinutes(state, sheet.id);
  const sheetMinutes = [...catMinutes.values()].reduce((a, b) => a + b, 0);
  const concepts = sheet.kind === "problems" ? sheet.items.filter((it) => !it.diff) : [];
  let shown = 0;

  return (
    <div className="page" style={{ "--c": color } as React.CSSProperties}>
      <div className="page-head">
        <div style={{ minWidth: 0 }}>
          <div className="label">
            {sheet.area === "dsa" ? "Skill track" : sheet.area === "cs" ? "CS subject" : "System design"} · Sources:{" "}
            {sheet.sources.map((s, i) => (
              <span key={s.url}>{i ? " · " : ""}<a href={s.url} target="_blank" rel="noreferrer">{s.label} ↗</a></span>
            ))}
          </div>
          <h1>{sheet.title}</h1>
          <p>{sheet.blurb}</p>
        </div>
        <div style={{ minWidth: 200, flex: "0 1 260px" }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className="num" style={{ fontSize: 24, fontWeight: 600 }}>{p.done}<span className="muted" style={{ fontSize: 15 }}> / {p.total}</span></span>
            <span className="muted small">{solvedToday ? `${solvedToday} today` : `${Math.round((p.done / p.total) * 100)}%`}</span>
          </div>
          <Meter value={p.done} total={p.total} color={color} />
          {sheetMinutes > 0 && <div className="small muted" style={{ marginTop: 6 }}>⏱ <span className="num">{fmtMinutes(sheetMinutes)}</span> focused on this sheet · <a href={url("focus")}>details</a></div>}
          {sheet.kind === "problems" && (
            <div className="row small muted" style={{ marginTop: 6, gap: 12 }}>
              {(["E", "M", "H"] as const).map((d) => (
                <span key={d} className="num"><span className={`d-${d}`}>●</span> {p.byDiff[d][0]}/{p.byDiff[d][1]}</span>
              ))}
              {concepts.length > 0 && (
                <span className="num" title="Concepts to learn">◇ {concepts.filter((it) => state.progress[it.id]?.status === "done").length}/{concepts.length} concepts</span>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="toolbar">
        <input type="search" id="sheet-search" placeholder={`Search ${sheet.short}…`} value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search" />
        <div className="seg" role="group" aria-label="Status filter">
          {(["all", "todo", ...(sheet.kind === "topics" ? ["learning"] : []), "done", "starred"] as StatusFilter[]).map((s) => (
            <button key={s} type="button" aria-pressed={status === s} onClick={() => setStatus(s)}>
              {s === "all" ? "All" : s === "todo" ? "To do" : s === "learning" ? "Learning" : s === "done" ? "Done" : "★ Starred"}
            </button>
          ))}
        </div>
        {sheet.kind === "problems" && (
          <div className="seg" role="group" aria-label="Difficulty filter">
            {(["all", "E", "M", "H"] as const).map((d) => (
              <button key={d} type="button" aria-pressed={diff === d} onClick={() => setDiff(d)}>{d === "all" ? "Any" : { E: "Easy", M: "Med", H: "Hard" }[d]}</button>
            ))}
          </div>
        )}
        {!filtering && (
          <button type="button" className="btn sm" onClick={() => setOpen(open.size ? new Set() : new Set(sheet.sections.map((s) => s.title)))}>
            {open.size ? "Collapse all" : "Expand all"}
          </button>
        )}
      </div>

      <div className="sheet-list stack" ref={listRef} style={{ gap: "inherit" }}>
      {sheet.sections.map((sec, si) => {
        const groups = sec.groups.map((g) => ({ ...g, items: g.items.filter(match) })).filter((g) => g.items.length);
        if (!groups.length) return null;
        shown += groups.reduce((a, g) => a + g.items.length, 0);
        const sp = p.sections[si];
        const isOpen = filtering || open.has(sec.title);
        return (
          <details
            key={sec.title}
            className="section"
            open={isOpen}
            onToggle={(e) => {
              if (filtering) return;
              const now = (e.currentTarget as HTMLDetailsElement).open;
              if (now === open.has(sec.title)) return;
              const n = new Set(open);
              if (now) n.add(sec.title);
              else n.delete(sec.title);
              setOpen(n);
            }}
          >
            <summary>
              <div className="row" style={{ flexWrap: "nowrap", minWidth: 0 }}>
                <span className="caret" aria-hidden="true">▸</span>
                <h2 style={{ minWidth: 0 }}>{sec.title}</h2>
                {sp.done === sp.total && <span className="chip" style={{ color: "var(--good)" }}>Complete</span>}
              </div>
              <div className="meter-wrap"><Meter value={sp.done} total={sp.total} color={color} /></div>
              <span className="num small muted">{sp.done}/{sp.total}</span>
              {bySection ? <FocusButton sheet={sheet} category={sec.title} minutes={catMinutes.get(sec.title) ?? 0} /> : <span />}
            </summary>
            {isOpen && sectionLinks(sheet, sec).length > 0 && (
              <div className="learn-row">
                <span className="label">Learn this topic</span>
                {sectionLinks(sheet, sec).map((l) => (
                  <a key={l.label} href={l.url} target="_blank" rel="noreferrer">{l.label} ↗</a>
                ))}
              </div>
            )}
            {isOpen &&
              groups.map((g) => {
                const gd = g.items.filter((it) => state.progress[it.id]?.status === "done").length;
                return (
                  <div key={g.title}>
                    {(sec.groups.length > 1 || g.title !== sec.title) && (
                      <div className="group-title">
                        <h3>{g.title}</h3>
                        <span className="num small muted">{gd}/{g.items.length}</span>
                        {!bySection && (
                          <span style={{ marginLeft: "auto" }}>
                            <FocusButton sheet={sheet} category={g.title} minutes={catMinutes.get(g.title) ?? 0} />
                          </span>
                        )}
                      </div>
                    )}
                    <div className="items">
                      {g.items.map((it) => (
                        <Row key={it.id} sheet={sheet} item={it} p={state.progress[it.id]} hasNote={noted.has(it.id)} dispatch={dispatch} />
                      ))}
                    </div>
                  </div>
                );
              })}
          </details>
        );
      })}
      </div>
      {shown === 0 && <div className="empty">Nothing matches these filters.</div>}
    </div>
  );
}

/** With the pointer over a row or focus inside it: X marks it done, R makes it due for revision, N opens its notes. */
function useRowKeys(ref: React.RefObject<HTMLElement>, sheet: Sheet, progress: Record<string, ItemProgress>, dispatch: (a: Action) => void) {
  const toast = useToast();
  const latest = useRef(progress);
  latest.current = progress;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t.isContentEditable || (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && (t as HTMLInputElement).type !== "checkbox")) return;
      const key = e.key.toLowerCase();
      if (key !== "x" && key !== "r" && key !== "n") return;
      const row = (t.closest?.(".it") ?? ref.current?.querySelector(".it:hover")) as HTMLElement | null;
      const id = row?.dataset.item;
      if (!id) return;
      e.preventDefault();
      if (key === "n") return openNotesPanel(id);
      const done = latest.current[id]?.status === "done";
      if (key === "x") {
        dispatch(sheet.kind === "problems" ? { type: "toggleProblem", id } : { type: "setStatus", id, status: done ? "todo" : "done" });
        toast(done ? "Marked not done" : "Marked done");
      } else if (done) {
        dispatch({ type: "dueNow", key: "item:" + id });
        toast("Due for revision today");
      } else toast("Mark it done first, then it can come up for revision");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ref, sheet, dispatch, toast]);
}

/** Starts the focus timer tagged with this category, showing time already spent on it. */
function FocusButton({ sheet, category, minutes }: { sheet: Sheet; category: string; minutes: number }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const t = state.timer;
  const live = !!t && t.sheetId === sheet.id && t.category === category;
  return (
    <span className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
      {minutes > 0 && <span className="num small muted" title="Focused time on this topic">{fmtMinutes(minutes)}</span>}
      <button
        type="button"
        className={"focus-btn" + (live ? " live" : "")}
        title={live ? "Open the running timer" : `Start a focus timer on ${category}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (live) {
            navigate("focus");
            return;
          }
          dispatch({ type: "startTimer", tag: { area: sheet.area, sheetId: sheet.id, category }, target: t?.target ?? 50 });
          toast(t ? "Saved the previous session and started a new one" : `Focus started on ${category}`);
          if (state.settings.focusOpensNotes) void openTopicNotes({ area: sheet.area, sheetId: sheet.id, category });
        }}
      >
        {live ? "● Focusing" : "⏱ Focus"}
      </button>
    </span>
  );
}

const Row = memo(function Row({ sheet, item, p, hasNote, dispatch }: { sheet: Sheet; item: Item; p?: ItemProgress; hasNote: boolean; dispatch: (a: Action) => void }) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [labelling, setLabelling] = useState(false);
  const status = p?.status ?? "todo";
  const done = status === "done";
  const links = p?.link ? [{ label: "My link", url: p.link }, ...itemLinks(sheet, item)] : itemLinks(sheet, item);

  return (
    <div className={"it" + (done ? " done" : "")} data-item={item.id}>
      {sheet.kind === "problems" ? (
        <input
          type="checkbox"
          className="check"
          id={"c-" + item.id}
          checked={done}
          aria-label={`Mark ${item.title} solved`}
          onChange={() => {
            dispatch({ type: "toggleProblem", id: item.id });
            if (!done) toast("Solved. It comes back for revision in 7 days");
          }}
        />
      ) : (
        <button type="button" className="status-btn" data-s={status} onClick={() => dispatch({ type: "setStatus", id: item.id, status: NEXT_STATUS[status] })} title="Click to change status">
          {STATUS_LABEL[status]}
        </button>
      )}
      <div style={{ minWidth: 0 }}>
        <label className="t" htmlFor={sheet.kind === "problems" ? "c-" + item.id : undefined}>{item.title}</label>
        <div className="meta">
          <DiffPill d={item.diff} />
          {links.map((l) => (
            <a key={l.label} href={l.url} target="_blank" rel="noreferrer">{l.label} ↗</a>
          ))}
          {done && p?.doneOn && <span>done {fmt(p.doneOn)}</span>}
          {done && (
            <span className="conf" role="group" aria-label="How did it go">
              {([1, 2, 3] as Confidence[]).map((c) => (
                <button key={c} type="button" aria-pressed={(p?.conf ?? 2) === c} onClick={() => dispatch({ type: "setConf", id: item.id, conf: c })}>{CONF_LABEL[c]}</button>
              ))}
            </span>
          )}
          {done && p?.next && <span>revise {fmt(p.next)}</span>}
          {done && p && p.next === null && <span style={{ color: "var(--good)" }}>mastered</span>}
          {p?.mistakes?.map((m) => <span key={m.tag} className="mistake-tag">{MISTAKE_LABEL[m.tag]}</span>)}
          {p?.note && !editing && <span style={{ color: "var(--ink)" }}>📝 {p.note.length > 80 ? p.note.slice(0, 80) + "…" : p.note}</span>}
        </div>
        {labelling && (
          <div className="row" style={{ gap: 6, marginTop: 6 }} role="group" aria-label="Mistake labels">
            {MISTAKE_TAGS.map((m) => (
              <button key={m} type="button" className="tag-toggle" aria-pressed={p?.mistakes?.some((x) => x.tag === m) ?? false} onClick={() => dispatch({ type: "toggleMistake", key: "item:" + item.id, tag: m })}>{MISTAKE_LABEL[m]}</button>
            ))}
          </div>
        )}
        {editing && (
          <form
            className="note-box"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const link = String(f.get("link") || "").trim();
              dispatch({ type: "patchItem", id: item.id, patch: { note: String(f.get("note") || "").trim() || undefined, link: safeLink(link) } });
              setEditing(false);
            }}
          >
            <textarea name="note" id={"n-" + item.id} defaultValue={p?.note ?? ""} placeholder="Approach, edge cases, the trick you missed…" autoFocus />
            <input type="url" name="link" id={"l-" + item.id} defaultValue={p?.link ?? ""} placeholder="Your own link (submission, notes, video)" />
            <div className="row">
              <button className="btn primary sm" type="submit">Save note</button>
              <button className="btn sm" type="button" onClick={() => setEditing(false)}>Cancel</button>
            </div>
          </form>
        )}
      </div>
      <div className="acts">
        <button type="button" className={"icon-btn" + (p?.starred ? " on" : "")} aria-pressed={!!p?.starred} aria-label="Star for later" title="Star for later" onClick={() => dispatch({ type: "patchItem", id: item.id, patch: { starred: !p?.starred } })}>
          {p?.starred ? "★" : "☆"}
        </button>
        <button type="button" className={"icon-btn" + (p?.mistakes?.length ? " on" : "")} aria-pressed={labelling} aria-label="Mistake labels" title="Label a mistake" onClick={() => setLabelling((v) => !v)}>🐞</button>
        <button type="button" className="icon-btn" aria-label="Quick note and link" title="Quick note and link" onClick={() => setEditing((v) => !v)}>✎</button>
        <button type="button" className={"icon-btn notes-btn" + (hasNote ? " on" : "")} aria-label={`Open notes for ${item.title}`} title="Open notes (N)" onClick={() => openNotesPanel(item.id)}>📓</button>
      </div>
    </div>
  );
});
