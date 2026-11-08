import { Suspense, lazy, useEffect, useRef } from "react";
import { lookupItem } from "../data";
import { url } from "../paths";
import { closeNotesPanel, useNotesPanel } from "../notes/panel";
import { allNotesNow, blankDoc, createNote, discardIfEmpty, getNote, liveNotes, noteForItem, startNotes, useAllNotes } from "../notes/store";
import { useStore } from "../store/store";
import { ErrorBoundary } from "./ui";

const NoteEditor = lazy(() => import("../notes/editor/NoteEditor"));

/** The note for a sheet item: the existing one, or a new one filed under its topic. */
export function ensureItemNote(itemId: string, quickNote?: string) {
  const hit = lookupItem(itemId);
  return createNote({
    itemId,
    title: hit?.item.title ?? "",
    folder: hit ? `${hit.sheet.short}/${hit.item.section}` : "",
    doc: blankDoc(quickNote),
  });
}

/** Slides out from the right on any page, holding the note for one problem or topic. */
export default function NotesPanel() {
  const itemId = useNotesPanel();
  return itemId ? <Panel key={itemId} itemId={itemId} /> : null;
}

function Panel({ itemId }: { itemId: string }) {
  const { state } = useStore();
  const all = useAllNotes();
  const made = useRef<string | null>(null);
  const hit = lookupItem(itemId);
  const note = noteForItem(all, itemId);
  const mentioned = liveNotes(all).filter((n) => n.id !== note?.id && n.itemLinks.includes(itemId));

  // Wait for notes to load before deciding one doesn't exist yet.
  useEffect(() => {
    let live = true;
    void startNotes().then(() => {
      if (!live) return;
      const found = noteForItem(allNotesNow(), itemId);
      if (!found && !made.current) made.current = ensureItemNote(itemId, state.progress[itemId]?.note).id;
    });
    return () => {
      live = false;
      // A note you opened and never wrote in isn't kept.
      if (made.current && getNote(made.current)) window.setTimeout(() => void discardIfEmpty(made.current!), 1000);
    };
    // Runs once per opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !document.querySelector(".modal-back, .suggest-host") && closeNotesPanel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <div className="panel-scrim" onClick={closeNotesPanel} />
      <aside className="notes-drawer" role="dialog" aria-label={`Notes for ${hit?.item.title ?? "this item"}`}>
        <div className="drawer-head">
          <div style={{ minWidth: 0 }}>
            <div className="label">{hit ? `${hit.sheet.short} · ${hit.item.section}` : "Notes"}</div>
          </div>
          <button type="button" className="icon-btn" aria-label="Close notes" onClick={closeNotesPanel}>×</button>
        </div>
        {note ? (
          <ErrorBoundary key={note.id} label="The editor">
            <Suspense fallback={<div className="empty">Opening the editor…</div>}>
              <NoteEditor note={note} compact />
            </Suspense>
          </ErrorBoundary>
        ) : (
          <div className="empty">Opening the editor…</div>
        )}
        {mentioned.length > 0 && (
          <div className="small">
            <div className="label">Mentioned in</div>
            {mentioned.map((n) => <div key={n.id}><a href={url(`notes/${n.id}`)} onClick={closeNotesPanel}>{n.title || "Untitled"}</a></div>)}
          </div>
        )}
      </aside>
    </>
  );
}


