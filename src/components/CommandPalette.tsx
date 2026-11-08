import { useEffect, useMemo, useRef, useState } from "react";
import { SHEETS } from "../data";
import { fuzzyMatch } from "../store/fuzzy";
import { navigate } from "../router";
import { useStore } from "../store/store";
import { useToast } from "./ui";
import { createNote, liveNotes, useAllNotes } from "../notes/store";
import { openNotesPanel } from "../notes/panel";
import { searchNotes } from "../notes/search";
import { useSync } from "../sync/SyncProvider";

interface Command {
  id: string;
  title: string;
  hint?: string;
  group: string;
  run: () => void;
  /** Ctrl+Enter: mark done. */
  done?: () => void;
  /** Shift+Enter: due for revision. */
  due?: () => void;
}

export const PAGE_JUMPS: { key: string; route: string; label: string }[] = [
  { key: "d", route: "dashboard", label: "Dashboard" },
  { key: "n", route: "notes", label: "Notes" },
  { key: "a", route: "analytics", label: "Analytics" },
  { key: "f", route: "focus", label: "Focus timer" },
  { key: "r", route: "revise", label: "Revision" },
  { key: "c", route: "contests", label: "Contests" },
  { key: "j", route: "journal", label: "Journal" },
  { key: "s", route: "settings", label: "Settings" },
];

const ALL_ITEMS = SHEETS.flatMap((s) => s.items.map((it) => ({ id: it.id, title: it.title, where: `${s.short} · ${it.section}`, kind: s.kind })));

const isTyping = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
};

/** Ctrl+K, Ctrl+/, new note, and "g then a letter" to jump between pages. */
export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [help, setHelp] = useState(false);
  const toast = useToast();

  useEffect(() => {
    let awaitingJump = 0;
    const newNote = () => {
      const n = createNote();
      setOpen(false);
      navigate(`notes/${n.id}`);
    };
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === "k") {
        e.preventDefault();
        setHelp(false);
        setOpen((v) => !v);
      } else if (mod && (key === "/" || e.code === "Slash")) {
        e.preventDefault();
        setOpen(false);
        setHelp((v) => !v);
      } else if ((mod && e.shiftKey && key === "n") || (e.altKey && !mod && key === "n")) {
        // Browser tabs keep Ctrl+Shift+N for themselves, so Alt+N does the same job there.
        e.preventDefault();
        newNote();
      } else if (!mod && !e.altKey && !isTyping(e.target)) {
        if (key === "g") awaitingJump = Date.now();
        else if (Date.now() - awaitingJump < 1200) {
          awaitingJump = 0;
          const jump = PAGE_JUMPS.find((p) => p.key === key);
          if (jump) {
            e.preventDefault();
            navigate(jump.route);
          }
        }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [toast]);

  return (
    <>
      {open && <Palette onClose={() => setOpen(false)} onHelp={() => { setOpen(false); setHelp(true); }} />}
      {help && <ShortcutList onClose={() => setHelp(false)} />}
    </>
  );
}

function Palette({ onClose, onHelp }: { onClose: () => void; onHelp: () => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const all = useAllNotes();
  const { syncNow } = useSync();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const list = useRef<HTMLDivElement>(null);

  const commands = useMemo<Command[]>(() => {
    const q = query.trim();
    const go = (fn: () => void) => () => {
      onClose();
      fn();
    };
    const actions: Command[] = [
      { id: "new", title: "New note", hint: "Ctrl+Shift+N", group: "Actions", run: go(() => navigate(`notes/${createNote().id}`)) },
      { id: "sync", title: "Sync now", group: "Actions", run: go(() => void syncNow()) },
      { id: "keys", title: "Keyboard shortcuts", hint: "Ctrl+/", group: "Actions", run: onHelp },
    ];
    const pages: Command[] = [
      ...PAGE_JUMPS.map((p) => ({ id: "p-" + p.route, title: p.label, hint: `g ${p.key}`, group: "Pages", run: go(() => navigate(p.route)) })),
      ...SHEETS.map((s) => ({ id: "s-" + s.id, title: s.title, hint: "Sheet", group: "Pages", run: go(() => navigate(`sheet/${s.id}`)) })),
    ];
    const live = liveNotes(all);
    const notes: Command[] = (q ? searchNotes(all, q, 6).map((h) => h.note) : live.slice(0, 4)).map((n) => ({
      id: "n-" + n.id,
      title: n.title || "Untitled",
      hint: n.folder,
      group: "Notes",
      run: go(() => navigate(`notes/${n.id}`)),
    }));
    const problems: Command[] = q
      ? fuzzyMatch(ALL_ITEMS, q, (i) => i.title, 8).map((it) => ({
          id: "i-" + it.id,
          title: it.title,
          hint: it.where,
          group: "Problems and topics",
          run: go(() => openNotesPanel(it.id)),
          done: go(() => {
            dispatch(it.kind === "problems" ? { type: "toggleProblem", id: it.id } : { type: "setStatus", id: it.id, status: "done" });
            toast(`${it.title}: updated`);
          }),
          due: go(() => {
            if (state.progress[it.id]?.status === "done") {
              dispatch({ type: "dueNow", key: "item:" + it.id });
              toast("Due for revision today");
            } else toast("Mark it done first, then it can come up for revision");
          }),
        }))
      : [];
    const filter = (c: Command[]) => (q ? fuzzyMatch(c, q, (x) => x.title, 6) : c);
    return [...filter(actions), ...problems, ...notes, ...filter(pages)];
  }, [query, all, state.progress, dispatch, toast, onClose, onHelp, syncNow]);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const onKey = (e: React.KeyboardEvent) => {
    const c = commands[active];
    if (e.key === "ArrowDown") setActive((i) => Math.min(commands.length - 1, i + 1));
    else if (e.key === "ArrowUp") setActive((i) => Math.max(0, i - 1));
    else if (e.key === "Escape") onClose();
    else if (e.key === "Enter" && c) {
      if ((e.ctrlKey || e.metaKey) && c.done) c.done();
      else if (e.shiftKey && c.due) c.due();
      else c.run();
    } else return;
    e.preventDefault();
    e.stopPropagation();
  };

  let group = "";
  return (
    <div className="palette-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette" role="dialog" aria-label="Command palette">
        <input autoFocus type="text" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onKey} placeholder="Search problems, notes and pages…" aria-label="Search commands" />
        <div className="palette-list" ref={list} role="listbox">
          {commands.length === 0 && <div className="empty" style={{ padding: 12 }}>Nothing matches.</div>}
          {commands.map((c, i) => {
            const head = c.group !== group ? c.group : null;
            group = c.group;
            return (
              <div key={c.id}>
                {head && <div className="palette-group">{head}</div>}
                <button type="button" className="palette-item" role="option" aria-selected={i === active} onMouseMove={() => setActive(i)} onClick={c.run}>
                  <span className="t">{c.title}</span>
                  {c.hint && <span className="h">{c.hint}</span>}
                </button>
              </div>
            );
          })}
        </div>
        <div className="palette-foot">
          <span><kbd>Enter</kbd> open</span>
          {commands[active]?.done && <><span><kbd>Ctrl</kbd>+<kbd>Enter</kbd> mark done</span><span><kbd>Shift</kbd>+<kbd>Enter</kbd> due for revision</span></>}
        </div>
      </div>
    </div>
  );
}

const K = ({ k }: { k: string }) => <>{k.split("+").map((x, i) => <span key={x}>{i ? "+" : ""}<kbd>{x}</kbd></span>)}</>;

function ShortcutList({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const sections: [string, [string, string][]][] = [
    ["Everywhere", [["Command palette", "Ctrl+K"], ["New note", "Ctrl+Shift+N"], ["New note in a browser tab", "Alt+N"], ["This list", "Ctrl+/"]]],
    ["Jump to a page", PAGE_JUMPS.map((p) => [p.label, `g then ${p.key}`] as [string, string])],
    ["On a sheet, with the pointer over a row", [["Mark done", "X"], ["Due for revision", "R"], ["Open notes", "N"]]],
    ["In the command palette, on a problem", [["Open notes", "Enter"], ["Mark done", "Ctrl+Enter"], ["Due for revision", "Shift+Enter"]]],
    ["In a note", [["Insert a block", "/"], ["Link a problem", "@"], ["Link a note", "[["], ["Find and replace", "Ctrl+F"], ["Undo", "Ctrl+Z"], ["Redo", "Ctrl+Y"], ["Open a link", "Ctrl+click"]]],
  ];
  return (
    <div className="modal-back" style={{ zIndex: 3000 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal wide" role="dialog" aria-label="Keyboard shortcuts">
        <div className="panel-head"><h2>Keyboard shortcuts</h2><button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>×</button></div>
        <div className="keys">
          {sections.map(([title, rows]) => [
            <div key={title} className="label keys-head">{title}</div>,
            ...rows.flatMap(([label, keys]) => [<span key={title + label}>{label}</span>, <span key={title + label + "k"}>{keys.includes(" then ") ? <kbd>{keys}</kbd> : <K k={keys} />}</span>]),
          ])}
        </div>
      </div>
    </div>
  );
}
