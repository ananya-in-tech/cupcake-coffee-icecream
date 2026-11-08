import DragHandle from "@tiptap/extension-drag-handle-react";
import type { TableOfContentDataItem } from "@tiptap/extension-table-of-contents";
import type { Editor } from "@tiptap/core";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import { BubbleMenu, FloatingMenu } from "@tiptap/react/menus";
import "katex/dist/katex.min.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useToast } from "../../components/ui";
import { navigate } from "../../router";
import { today } from "../../store/dates";
import { useStore } from "../../store/store";
import { saveFile } from "../../platform";
import { cardsFromNote } from "../flashcards";
import { noteFileName, noteToMarkdown } from "../markdown";
import { backlinksOf, restoreVersion, saveNote, trashNote, useAllNotes, versionsOf } from "../store";
import { TEMPLATES } from "../templates";
import { isEmptyDoc, plainText, readingMinutes, snippet } from "../text";
import type { Note, NoteNode, NoteVersion } from "../types";
import { buildExtensions, insertImages } from "./extensions";
import type { EditorHooks } from "./slash";
import "./editor.css";

const SAVE_DELAY = 800;

const HIGHLIGHTS = [
  { label: "Yellow", color: "#ffe066" },
  { label: "Green", color: "#a5eeb4" },
  { label: "Blue", color: "#a5d8ff" },
  { label: "Pink", color: "#ffc2dd" },
];
const COLOURS = [
  { label: "Orange", color: "#e8590c" },
  { label: "Green", color: "#2f9e44" },
  { label: "Blue", color: "#1c7ed6" },
  { label: "Purple", color: "#9c36b5" },
  { label: "Red", color: "#e03131" },
];

type MathEdit = { kind: "inline" | "block"; latex: string; pos?: number };

/** The editor's callbacks are fixed when it's created, so they reach current React state through a ref. */
function useHooks(onMath: (m: MathEdit) => void, onToc: (t: TableOfContentDataItem[]) => void, fileInput: React.RefObject<HTMLInputElement>, editorRef: React.MutableRefObject<Editor | null>) {
  const latest = useRef({ onMath, onToc });
  latest.current = { onMath, onToc };
  return useMemo<EditorHooks>(
    () => ({
      editor: () => editorRef.current,
      pickImage: () => fileInput.current?.click(),
      editMath: (_e, kind, latex, pos) => latest.current.onMath({ kind, latex, pos }),
      onToc: (items) => latest.current.onToc(items as TableOfContentDataItem[]),
    }),
    [fileInput, editorRef]
  );
}

export interface NoteEditorProps {
  note: Note;
  /** The narrower form used in the slide-out panel. */
  compact?: boolean;
  /** Full screen, with the sidebar hidden. */
  focus?: boolean;
}

export default function NoteEditor({ note, compact, focus }: NoteEditorProps) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const notes = useAllNotes();
  const [title, setTitle] = useState(note.title);
  const [status, setStatus] = useState<"saved" | "saving">("saved");
  const [toc, setToc] = useState<TableOfContentDataItem[]>([]);
  const [showToc, setShowToc] = useState(false);
  const [finding, setFinding] = useState(false);
  const [history, setHistory] = useState(false);
  const [math, setMath] = useState<MathEdit | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const editorRef = useRef<Editor | null>(null);
  // The contents list first arrives while the editor is being created, before this component has mounted.
  const mounted = useRef(false);
  const tocItems = useRef<TableOfContentDataItem[]>([]);
  const onToc = useCallback((items: TableOfContentDataItem[]) => {
    tocItems.current = items;
    if (mounted.current) setToc(items);
  }, []);
  useEffect(() => {
    mounted.current = true;
    setToc(tocItems.current);
    return () => {
      mounted.current = false;
    };
  }, []);
  const hooks = useHooks(setMath, onToc, fileInput, editorRef);
  const timer = useRef<number>();
  const pending = useRef(false);
  const lastDoc = useRef(note.doc);
  const titleRef = useRef(note.title);

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current);
    if (!pending.current) return;
    pending.current = false;
    const ed = editorRef.current;
    if (!ed || ed.isDestroyed) return;
    const doc = ed.getJSON() as NoteNode;
    lastDoc.current = doc;
    await saveNote(note.id, { doc, title: titleRef.current });
    dispatch({ type: "noteEdited", id: note.id, date: today() });
    setStatus("saved");
  }, [note.id, dispatch]);

  const schedule = useCallback(() => {
    pending.current = true;
    setStatus("saving");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void flush(), SAVE_DELAY);
  }, [flush]);

  const editor = useEditor({
    extensions: useMemo(() => buildExtensions(hooks), [hooks]),
    content: note.doc,
    immediatelyRender: true,
    shouldRerenderOnTransaction: false,
    onUpdate: schedule,
    editorProps: {
      attributes: { class: "note-doc", "aria-label": "Note text" },
      handleClick(_view, _pos, event) {
        // Links open with Ctrl+click, so a plain click can still edit them.
        const a = (event.target as HTMLElement).closest?.("a[href]") as HTMLAnchorElement | null;
        if (!a || a.closest(".chip-wrap")) return false;
        if (event.ctrlKey || event.metaKey) {
          window.open(a.href, "_blank", "noopener,noreferrer");
          return true;
        }
        return false;
      },
      handleKeyDown(_view, event) {
        if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === "f") {
          event.preventDefault();
          setFinding(true);
          return true;
        }
        return false;
      },
    },
  });
  editorRef.current = editor;

  // Save whatever is waiting when leaving the note or hiding the page.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") void flush();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      void flush();
    };
  }, [flush]);

  // A newer copy arrived from another tab or device while you weren't typing.
  useEffect(() => {
    if (note.doc === lastDoc.current || pending.current || !editor) return;
    lastDoc.current = note.doc;
    editor.commands.setContent(note.doc, { emitUpdate: false });
    setTitle(note.title);
    titleRef.current = note.title;
  }, [note.doc, note.title, editor]);

  useEffect(() => {
    if (!isEmptyDoc(note.doc) || title) return;
    editor?.commands.focus("end");
    // Only when a new note opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const count = useEditorState({
    editor,
    // Storage is empty while the editor is being replaced, so this can run before the count exists.
    selector: ({ editor: e }) => ({ words: e?.storage.characterCount?.words() ?? null }),
  });

  const makeCards = () => {
    void flush();
    const doc = editor.getJSON() as NoteNode;
    const drafts = cardsFromNote({ title: titleRef.current, doc });
    if (!drafts.length) {
      toast("Add a toggle or a callout first: those become cards");
      return;
    }
    const t = today();
    dispatch({
      type: "upsertCards",
      cards: drafts.map((d) => ({ ...d, id: note.id + "-" + d.source, noteId: note.id, created: t, next: t, reps: 0, interval: 0, ease: 2.5, stage: 0 })),
    });
    toast(`${drafts.length} flashcard${drafts.length === 1 ? "" : "s"} ready in Revision`);
  };

  const exportMd = () => {
    void flush();
    const md = noteToMarkdown({ title: titleRef.current, tags: note.tags, doc: editor.getJSON() as NoteNode });
    void saveFile(noteFileName(titleRef.current) + ".md", new Blob([md], { type: "text/markdown" }));
  };

  const startTimer = () => {
    if (state.timer) {
      navigate("focus");
      return;
    }
    dispatch({ type: "startTimer", tag: { area: "dsa", label: titleRef.current || undefined }, target: 50 });
    toast("Focus timer started");
  };

  const backlinks = backlinksOf(notes, note.id);
  const words = count?.words ?? note.words;
  const empty = isEmptyDoc(note.doc) && !pending.current;

  return (
    <div className={"note-editor" + (compact ? " compact" : "") + (focus ? " focus" : "")}>
      <div className="note-bar">
        <span className={"save-state " + status} role="status">{status === "saving" ? "Saving…" : "Saved ✓"}</span>
        <span className="muted small num">{words} word{words === 1 ? "" : "s"} · {readingMinutes(words)} min read</span>
        <span className="spacer" />
        <button type="button" className="bar-btn" aria-pressed={finding} title="Find and replace (Ctrl+F)" onClick={() => setFinding((v) => !v)}>Find</button>
        {!compact && <button type="button" className="bar-btn" aria-pressed={showToc} title="Table of contents" onClick={() => setShowToc((v) => !v)}>Contents</button>}
        <button type="button" className="bar-btn" title="Version history" onClick={() => { void flush(); setHistory(true); }}>History</button>
        <button type="button" className="bar-btn" title="Turn toggles and callouts into Revise cards" onClick={makeCards}>Flashcards</button>
        <button type="button" className="bar-btn" title="Download as Markdown" onClick={exportMd}>.md</button>
        <button type="button" className="bar-btn" aria-pressed={note.pinned} title="Pin to the top of your notes" onClick={() => void saveNote(note.id, { pinned: !note.pinned })}>{note.pinned ? "★ Pinned" : "☆ Pin"}</button>
        {focus ? (
          <>
            <button type="button" className="bar-btn" onClick={startTimer}>{state.timer ? "● Timer" : "⏱ Start timer"}</button>
            <button type="button" className="bar-btn" onClick={() => navigate(`notes/${note.id}`)}>Exit focus</button>
          </>
        ) : (
          <button type="button" className="bar-btn" title="Full-screen focus mode" onClick={() => navigate(`notes/${note.id}/focus`)}>Focus</button>
        )}
      </div>

      {finding && <FindBar editor={editor} onClose={() => { editor.commands.setFindTerm(""); setFinding(false); editor.commands.focus(); }} />}

      <div className="note-main">
        <div className="note-paper">
          <input
            className="note-title"
            value={title}
            placeholder="Untitled"
            aria-label="Note title"
            onChange={(e) => {
              setTitle(e.target.value);
              titleRef.current = e.target.value;
              schedule();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                editor.commands.focus("start");
              }
            }}
          />
          {!focus && <NoteDetails note={note} />}
          {empty && (
            <div className="template-row">
              <span className="muted small">Start from:</span>
              {TEMPLATES.map((t) => (
                <button key={t.id} type="button" className="bar-btn" title={t.blurb} onClick={() => editor.chain().focus().setContent({ type: "doc", content: t.content }).run()}>{t.label}</button>
              ))}
            </div>
          )}

          <DragHandle editor={editor}><div className="drag-grip" title="Drag to move">⠿</div></DragHandle>

          <BubbleMenu editor={editor} shouldShow={({ editor: e, state: s }) => !s.selection.empty && e.isEditable && !e.isActive("codeBlock") && !e.isActive("image") && !e.isActive("mermaid")}>
            <FormatMenu editor={editor} />
          </BubbleMenu>

          <BubbleMenu editor={editor} pluginKey="tableMenu" shouldShow={({ editor: e, state: s }) => s.selection.empty && e.isActive("table")} options={{ placement: "top-start" }}>
            <div className="bubble">
              <button type="button" onClick={() => editor.chain().focus().addRowAfter().run()}>+ Row</button>
              <button type="button" onClick={() => editor.chain().focus().addColumnAfter().run()}>+ Column</button>
              <button type="button" onClick={() => editor.chain().focus().deleteRow().run()}>− Row</button>
              <button type="button" onClick={() => editor.chain().focus().deleteColumn().run()}>− Column</button>
              <button type="button" onClick={() => editor.chain().focus().toggleHeaderRow().run()}>Header</button>
              <button type="button" onClick={() => editor.chain().focus().deleteTable().run()}>Delete</button>
            </div>
          </BubbleMenu>

          <FloatingMenu
            editor={editor}
            shouldShow={({ editor: e, state: s }) => {
              const { $from, empty: none } = s.selection;
              return none && e.isEditable && $from.depth === 1 && $from.parent.type.name === "paragraph" && $from.parent.content.size === 0;
            }}
            options={{ placement: "left", offset: 6 }}
          >
            <button type="button" className="plus-btn" aria-label="Insert a block" title="Insert a block" onClick={() => editor.chain().focus().insertContent("/").run()}>+</button>
          </FloatingMenu>

          <EditorContent editor={editor} />

          {backlinks.length > 0 && (
            <section className="backlinks">
              <div className="label">Linked from</div>
              {backlinks.map((b) => <a key={b.id} href={`${import.meta.env.BASE_URL}notes/${b.id}`}>{b.title || "Untitled"}</a>)}
            </section>
          )}
        </div>

        {showToc && !compact && (
          <aside className="note-toc" aria-label="Table of contents">
            <div className="label">Contents</div>
            {toc.length === 0 && <div className="muted small">Headings appear here.</div>}
            {toc.map((item) => (
              <button
                key={item.id}
                type="button"
                data-active={item.isActive || undefined}
                style={{ paddingLeft: 6 + (item.level - 1) * 12 }}
                onClick={() => {
                  const el = editor.view.dom.querySelector(`[data-toc-id="${item.id}"]`);
                  el?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
              >
                {item.textContent}
              </button>
            ))}
          </aside>
        )}
      </div>

      <input
        ref={fileInput}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        multiple
        hidden
        onChange={(e) => {
          void insertImages(editor, [...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
      {math && <MathDialog edit={math} editor={editor} onClose={() => setMath(null)} />}
      {history && <HistoryDialog note={note} onClose={() => setHistory(false)} onTrash={() => { void trashNote(note.id); navigate("notes"); }} />}
    </div>
  );
}

/** Folder and tags. */
function NoteDetails({ note }: { note: Note }) {
  const [tag, setTag] = useState("");
  const add = () => {
    const t = tag.trim().replace(/^#/, "").toLowerCase();
    if (t && !note.tags.includes(t)) void saveNote(note.id, { tags: [...note.tags, t] });
    setTag("");
  };
  return (
    <div className="note-meta">
      <label className="small muted">
        📁
        <input
          type="text"
          key={note.folder}
          defaultValue={note.folder}
          placeholder="Folder, like DSA/Graphs"
          aria-label="Folder"
          onBlur={(e) => {
            const f = e.target.value.split("/").map((s) => s.trim()).filter(Boolean).join("/");
            if (f !== note.folder) void saveNote(note.id, { folder: f });
          }}
        />
      </label>
      {note.tags.map((t) => (
        <button key={t} type="button" className="tag" title="Remove tag" onClick={() => void saveNote(note.id, { tags: note.tags.filter((x) => x !== t) })}>#{t} ×</button>
      ))}
      <input
        type="text"
        className="tag-input"
        value={tag}
        placeholder="Add tag"
        aria-label="Add a tag"
        onChange={(e) => setTag(e.target.value)}
        onBlur={add}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            add();
          }
        }}
      />
    </div>
  );
}

/** The menu that appears when you select text. */
function FormatMenu({ editor }: { editor: Editor }) {
  const [linking, setLinking] = useState(false);
  const [href, setHref] = useState("");
  const [palette, setPalette] = useState<"highlight" | "color" | null>(null);
  const on = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      link: e.isActive("link"),
      highlight: e.isActive("highlight"),
    }),
  });
  const chain = () => editor.chain().focus();
  const openLink = () => {
    setHref((editor.getAttributes("link").href as string) ?? "");
    setLinking(true);
  };
  const applyLink = () => {
    const v = href.trim();
    if (v) chain().extendMarkRange("link").setLink({ href: /^[a-z]+:/i.test(v) ? v : "https://" + v }).run();
    else chain().extendMarkRange("link").unsetLink().run();
    setLinking(false);
  };

  if (linking)
    return (
      <div className="bubble">
        <input
          autoFocus
          type="url"
          value={href}
          placeholder="https://…"
          aria-label="Link address"
          onChange={(e) => setHref(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              applyLink();
            }
            if (e.key === "Escape") setLinking(false);
          }}
        />
        <button type="button" onClick={applyLink}>Save</button>
        {on.link && <button type="button" onClick={() => { chain().extendMarkRange("link").unsetLink().run(); setLinking(false); }}>Remove</button>}
      </div>
    );

  return (
    <div className="bubble">
      <button type="button" aria-pressed={on.bold} title="Bold (Ctrl+B)" onClick={() => chain().toggleBold().run()}><b>B</b></button>
      <button type="button" aria-pressed={on.italic} title="Italic (Ctrl+I)" onClick={() => chain().toggleItalic().run()}><i>I</i></button>
      <button type="button" aria-pressed={on.underline} title="Underline (Ctrl+U)" onClick={() => chain().toggleUnderline().run()}><u>U</u></button>
      <button type="button" aria-pressed={on.strike} title="Strikethrough" onClick={() => chain().toggleStrike().run()}><s>S</s></button>
      <button type="button" aria-pressed={on.code} title="Inline code" onClick={() => chain().toggleCode().run()}>{"</>"}</button>
      <button type="button" aria-pressed={on.link} title="Link" onClick={openLink}>Link</button>
      <button type="button" aria-pressed={on.highlight} title="Highlighter" onClick={() => setPalette(palette === "highlight" ? null : "highlight")}>🖍</button>
      <button type="button" title="Text colour" onClick={() => setPalette(palette === "color" ? null : "color")}>A</button>
      {palette === "highlight" && (
        <span className="swatches">
          {HIGHLIGHTS.map((c) => <button key={c.color} type="button" aria-label={c.label} style={{ background: c.color }} onClick={() => chain().toggleHighlight({ color: c.color }).run()} />)}
          <button type="button" aria-label="No highlight" onClick={() => chain().unsetHighlight().run()}>×</button>
        </span>
      )}
      {palette === "color" && (
        <span className="swatches">
          {COLOURS.map((c) => <button key={c.color} type="button" aria-label={c.label} style={{ background: c.color }} onClick={() => chain().setColor(c.color).run()} />)}
          <button type="button" aria-label="Default colour" onClick={() => chain().unsetColor().run()}>×</button>
        </span>
      )}
    </div>
  );
}

function FindBar({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const [term, setTerm] = useState("");
  const [replace, setReplace] = useState("");
  const [, bump] = useState(0);
  const f = editor.storage.find;
  const run = (fn: () => void) => {
    fn();
    bump((n) => n + 1);
  };
  return (
    <div className="find-bar" role="search">
      <input
        autoFocus
        type="search"
        value={term}
        placeholder="Find"
        aria-label="Find"
        onChange={(e) => {
          setTerm(e.target.value);
          run(() => editor.commands.setFindTerm(e.target.value));
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
          if (e.key === "Enter") {
            e.preventDefault();
            run(() => editor.commands.findStep(e.shiftKey ? -1 : 1));
          }
        }}
      />
      <span className="num small muted">{f.matches.length ? `${f.index + 1}/${f.matches.length}` : term ? "0" : ""}</span>
      <button type="button" className="bar-btn" aria-label="Previous match" onClick={() => run(() => editor.commands.findStep(-1))}>↑</button>
      <button type="button" className="bar-btn" aria-label="Next match" onClick={() => run(() => editor.commands.findStep(1))}>↓</button>
      <input type="text" value={replace} placeholder="Replace with" aria-label="Replace with" onChange={(e) => setReplace(e.target.value)} onKeyDown={(e) => e.key === "Escape" && onClose()} />
      <button type="button" className="bar-btn" disabled={!f.matches.length} onClick={() => run(() => editor.commands.replaceCurrent(replace))}>Replace</button>
      <button type="button" className="bar-btn" disabled={!f.matches.length} onClick={() => run(() => editor.commands.replaceEvery(replace))}>All</button>
      <button type="button" className="bar-btn" aria-label="Close find" onClick={onClose}>×</button>
    </div>
  );
}

function MathDialog({ edit, editor, onClose }: { edit: MathEdit; editor: Editor; onClose: () => void }) {
  const [latex, setLatex] = useState(edit.latex);
  const preview = useRef<HTMLDivElement>(null);
  useEffect(() => {
    void import("katex").then(({ default: katex }) => {
      if (preview.current) katex.render(latex || "\\;", preview.current, { throwOnError: false, displayMode: edit.kind === "block" });
    });
  }, [latex, edit.kind]);
  const save = () => {
    const c = editor.chain().focus();
    if (!latex.trim()) {
      if (edit.pos !== undefined) c.deleteRange({ from: edit.pos, to: edit.pos + 1 }).run();
    } else if (edit.pos !== undefined) {
      if (edit.kind === "inline") c.updateInlineMath({ latex, pos: edit.pos }).run();
      else c.updateBlockMath({ latex, pos: edit.pos }).run();
    } else if (edit.kind === "inline") c.insertInlineMath({ latex }).run();
    else c.insertBlockMath({ latex }).run();
    onClose();
  };
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-label="Edit formula">
        <h2>Formula</h2>
        <textarea
          autoFocus
          value={latex}
          spellCheck={false}
          placeholder="O(n \log n)"
          aria-label="LaTeX"
          onChange={(e) => setLatex(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") onClose();
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              save();
            }
          }}
        />
        <div className="math-preview" ref={preview} />
        <div className="row">
          <button type="button" className="btn primary sm" onClick={save}>Save</button>
          <button type="button" className="btn sm" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

function HistoryDialog({ note, onClose, onTrash }: { note: Note; onClose: () => void; onTrash: () => void }) {
  const [list, setList] = useState<NoteVersion[] | null>(null);
  const [pick, setPick] = useState<NoteVersion | null>(null);
  const toast = useToast();
  useEffect(() => {
    void versionsOf(note.id).then((v) => {
      setList(v);
      setPick(v[0] ?? null);
    });
  }, [note.id]);
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()} onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className="modal wide" role="dialog" aria-label="Version history">
        <div className="panel-head">
          <h2>Version history</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>×</button>
        </div>
        {list?.length === 0 && <div className="empty">No earlier versions yet. A snapshot is kept every couple of minutes while you edit.</div>}
        {list && list.length > 0 && (
          <div className="history">
            <div className="history-list">
              {list.map((v) => (
                <button key={v.id} type="button" aria-pressed={pick?.id === v.id} onClick={() => setPick(v)}>
                  {new Date(v.at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                  <span className="muted small num"> · {v.words} words</span>
                </button>
              ))}
            </div>
            {pick && (
              <div className="history-preview">
                <div className="note-preview-title">{pick.title || "Untitled"}</div>
                <pre>{snippet(plainText(pick.doc), [], 1800)}</pre>
                <button
                  type="button"
                  className="btn primary sm"
                  onClick={() => {
                    void restoreVersion(pick).then(() => {
                      toast("Restored. Your text before this is saved in the history too");
                      onClose();
                    });
                  }}
                >
                  Restore this version
                </button>
              </div>
            )}
          </div>
        )}
        <div><button type="button" className="btn danger sm" onClick={onTrash}>Move note to trash</button></div>
      </div>
    </div>
  );
}

/** A note shown read-only, used when revealing your notes during revision. */
export function NoteReader({ doc }: { doc: NoteNode }) {
  const hooks = useMemo<EditorHooks>(() => ({ editor: () => null, pickImage: () => {}, editMath: () => {}, onToc: () => {} }), []);
  const editor = useEditor({ extensions: useMemo(() => buildExtensions(hooks), [hooks]), content: doc, editable: false, editorProps: { attributes: { class: "note-doc" } } }, [doc]);
  return (
    <div className="note-editor reader">
      <EditorContent editor={editor} />
    </div>
  );
}
