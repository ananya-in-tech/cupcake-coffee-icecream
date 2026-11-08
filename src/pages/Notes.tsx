import { Suspense, lazy, useMemo, useState } from "react";
import { ErrorBoundary, useToast } from "../components/ui";
import { url } from "../paths";
import { navigate } from "../router";
import { useStore } from "../store/store";
import { searchNotes } from "../notes/search";
import { createNote, folderList, liveNotes, renameFolder, restoreNote, useAllNotes, useNotesReady } from "../notes/store";
import { snippet } from "../notes/text";
import type { Note } from "../notes/types";

const NoteEditor = lazy(() => import("../notes/editor/NoteEditor"));

type View = { kind: "all" } | { kind: "folder"; path: string } | { kind: "tag"; tag: string } | { kind: "trash" };

const when = (ts: number) => new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });

export function EditorLoading() {
  return <div className="empty">Opening the editor…</div>;
}

export default function Notes({ noteId, focus }: { noteId?: string; focus?: boolean }) {
  const all = useAllNotes();
  const ready = useNotesReady();
  const note = noteId ? all.find((n) => n.id === noteId) : undefined;

  if (focus && note)
    return (
      <div className="focus-mode">
        <ErrorBoundary key={note.id} label="The editor">
          <Suspense fallback={<EditorLoading />}>
            <NoteEditor note={note} focus />
          </Suspense>
        </ErrorBoundary>
      </div>
    );

  return (
    <div className="page notes-page">
      <div className="page-head slim">
        <div>
          <div className="label">Your notes</div>
          <h1>Notes</h1>
        </div>
      </div>
      <div className="notes-layout">
        <NotesSidebar all={all} activeId={noteId} />
        <div className="notes-pane">
          {noteId ? (
            note ? (
              <ErrorBoundary key={note.id} label="The editor">
                <Suspense fallback={<EditorLoading />}>
                  <NoteEditor note={note} />
                </Suspense>
              </ErrorBoundary>
            ) : ready ? (
              <div className="empty">This note doesn't exist on this device. <a href={url("notes")}>Back to notes</a></div>
            ) : (
              <EditorLoading />
            )
          ) : (
            <NotesHome all={all} />
          )}
        </div>
      </div>
    </div>
  );
}

function NoteRow({ n, extra }: { n: Note; extra?: string }) {
  return (
    <a className="note-row" href={url(`notes/${n.id}`)}>
      <span className="note-row-title">{n.pinned ? "★ " : ""}{n.title || "Untitled"}</span>
      <span className="muted small">{extra ?? (n.folder ? `${n.folder} · ` : "") + when(n.updatedAt)}</span>
    </a>
  );
}

function NotesSidebar({ all, activeId }: { all: Note[]; activeId?: string }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View>({ kind: "all" });
  const [naming, setNaming] = useState<string | null>(null);
  const live = useMemo(() => liveNotes(all), [all]);
  const folders = folderList(all, state.settings.noteFolders);
  const tags = [...new Set(live.flatMap((n) => n.tags))].sort();
  const trash = all.filter((n) => n.deletedAt);
  const hits = useMemo(() => searchNotes(all, query), [all, query]);

  const list: Note[] =
    view.kind === "trash"
      ? trash
      : view.kind === "folder"
        ? live.filter((n) => n.folder === view.path || n.folder.startsWith(view.path + "/"))
        : view.kind === "tag"
          ? live.filter((n) => n.tags.includes(view.tag))
          : [];

  const newNote = () => {
    const n = createNote({ folder: view.kind === "folder" ? view.path : "" });
    navigate(`notes/${n.id}`);
  };

  const addFolder = (name: string) => {
    const path = name.split("/").map((s) => s.trim()).filter(Boolean).join("/");
    if (path && !folders.includes(path)) dispatch({ type: "settings", patch: { noteFolders: [...state.settings.noteFolders, path] } });
    setNaming(null);
  };

  const renameTo = async (from: string, to: string) => {
    const path = to.split("/").map((s) => s.trim()).filter(Boolean).join("/");
    if (path && path !== from) {
      await renameFolder(from, path);
      const kept = state.settings.noteFolders.filter((f) => f !== from);
      dispatch({ type: "settings", patch: { noteFolders: state.settings.noteFolders.includes(from) ? [...kept, path] : kept } });
      setView({ kind: "folder", path });
      toast("Folder renamed");
    }
  };

  return (
    <aside className="notes-side panel" aria-label="Notes">
      <button type="button" className="btn primary sm" onClick={newNote}>+ New note</button>
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search all notes and code…" aria-label="Search notes" />
      {query.trim() ? (
        <div className="note-list">
          <div className="label">{hits.length} result{hits.length === 1 ? "" : "s"}</div>
          {hits.map((h) => <NoteRow key={h.note.id} n={h.note} extra={snippet(h.note.text, h.terms, 90)} />)}
        </div>
      ) : (
        <>
          <button type="button" className="side-link" aria-pressed={view.kind === "all"} onClick={() => { setView({ kind: "all" }); navigate("notes"); }}>All notes <span className="num">{live.length}</span></button>

          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className="label">Folders</span>
            <button type="button" className="icon-btn" aria-label="New folder" title="New folder" onClick={() => setNaming("")}>+</button>
          </div>
          {naming !== null && (
            <input
              autoFocus
              type="text"
              placeholder="Folder name, or DSA/Graphs"
              aria-label="New folder name"
              onBlur={(e) => addFolder(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") addFolder(e.currentTarget.value);
                if (e.key === "Escape") setNaming(null);
              }}
            />
          )}
          <div className="folder-tree">
            {folders.length === 0 && <div className="muted small">No folders yet.</div>}
            {folders.map((f) => {
              const depth = f.split("/").length - 1;
              const name = f.split("/").pop();
              const active = view.kind === "folder" && view.path === f;
              return (
                <button
                  key={f}
                  type="button"
                  className="side-link"
                  aria-pressed={active}
                  style={{ paddingLeft: 8 + depth * 12 }}
                  title={active ? "Double-click to rename" : f}
                  onClick={() => setView({ kind: "folder", path: f })}
                  onDoubleClick={() => {
                    const to = window.prompt("Rename folder", f);
                    if (to) void renameTo(f, to);
                  }}
                >
                  📁 {name}
                </button>
              );
            })}
          </div>

          {tags.length > 0 && (
            <>
              <span className="label">Tags</span>
              <div className="row" style={{ gap: 4 }}>
                {tags.map((t) => (
                  <button key={t} type="button" className="tag" aria-pressed={view.kind === "tag" && view.tag === t} onClick={() => setView({ kind: "tag", tag: t })}>#{t}</button>
                ))}
              </div>
            </>
          )}

          {view.kind !== "all" && (
            <div className="note-list">
              {list.length === 0 && <div className="muted small">Nothing here.</div>}
              {list.map((n) =>
                view.kind === "trash" ? (
                  <div className="note-row" key={n.id}>
                    <span className="note-row-title">{n.title || "Untitled"}</span>
                    <button type="button" className="btn sm" onClick={() => { void restoreNote(n.id); toast("Note restored"); }}>Restore</button>
                  </div>
                ) : (
                  <a key={n.id} className="note-row" href={url(`notes/${n.id}`)} aria-current={n.id === activeId ? "page" : undefined}>
                    <span className="note-row-title">{n.title || "Untitled"}</span>
                  </a>
                )
              )}
            </div>
          )}
          <button type="button" className="side-link" aria-pressed={view.kind === "trash"} onClick={() => setView({ kind: "trash" })}>🗑 Trash <span className="num">{trash.length}</span></button>
        </>
      )}
    </aside>
  );
}

function NotesHome({ all }: { all: Note[] }) {
  const live = liveNotes(all);
  const pinned = live.filter((n) => n.pinned);
  if (!live.length)
    return (
      <section className="panel">
        <h2>Your first note</h2>
        <p className="muted" style={{ margin: 0, maxWidth: "60ch" }}>
          Notes work offline and stay on this device until you sync. Press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>N</kbd> for a new one, type <kbd>/</kbd> for blocks and templates, <kbd>@</kbd> to link a problem and <kbd>[[</kbd> to link another note.
        </p>
        <div><button type="button" className="btn primary" onClick={() => navigate(`notes/${createNote().id}`)}>Create a note</button></div>
      </section>
    );
  return (
    <div className="stack">
      {pinned.length > 0 && (
        <section className="panel">
          <h2>Pinned</h2>
          <div className="note-grid">{pinned.map((n) => <NoteCard key={n.id} n={n} />)}</div>
        </section>
      )}
      <section className="panel">
        <h2>Recent</h2>
        <div className="note-grid">{live.slice(0, 12).map((n) => <NoteCard key={n.id} n={n} />)}</div>
      </section>
    </div>
  );
}

function NoteCard({ n }: { n: Note }) {
  return (
    <a className="note-card" href={url(`notes/${n.id}`)}>
      <b>{n.title || "Untitled"}</b>
      <span className="muted small">{n.text ? snippet(n.text, [], 90) : "Empty note"}</span>
      <span className="muted small num">{when(n.updatedAt)}{n.folder ? ` · ${n.folder}` : ""}</span>
    </a>
  );
}

