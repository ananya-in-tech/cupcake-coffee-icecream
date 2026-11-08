import { InputRule, Extension, Node, mergeAttributes } from "@tiptap/core";
import Image from "@tiptap/extension-image";
import Mention from "@tiptap/extension-mention";
import { PluginKey } from "@tiptap/pm/state";
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from "@tiptap/react";
import { useEffect, useId, useRef, useState } from "react";
import { SHEETS, lookupItem } from "../../data";
import { url } from "../../paths";
import { useStore } from "../../store/store";
import { DiffPill } from "../../components/ui";
import { imageUrl } from "../images";
import { allNotesNow, createNote, useAllNotes } from "../store";
import { CALLOUTS, type CalloutKind } from "../templates";
import { fuzzyScore, suggestRender, type SuggestItem } from "./suggest";

/* ---------- callouts ---------- */

function CalloutView({ node, updateAttributes, editor }: ReactNodeViewProps) {
  const kind = node.attrs.kind as CalloutKind;
  return (
    <NodeViewWrapper className="callout" data-kind={kind}>
      <div className="callout-head" contentEditable={false}>
        <span aria-hidden="true">{CALLOUTS[kind]?.icon}</span>
        <select value={kind} aria-label="Callout type" disabled={!editor.isEditable} onChange={(e) => updateAttributes({ kind: e.target.value })}>
          {(Object.keys(CALLOUTS) as CalloutKind[]).map((k) => <option key={k} value={k}>{CALLOUTS[k].label}</option>)}
        </select>
      </div>
      <NodeViewContent className="callout-body" />
    </NodeViewWrapper>
  );
}

export const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,
  addAttributes() {
    return {
      kind: {
        default: "insight",
        parseHTML: (el) => el.getAttribute("data-kind") ?? "insight",
        renderHTML: (a) => ({ "data-kind": a.kind }),
      },
    };
  },
  parseHTML() {
    return [{ tag: "div[data-callout]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-callout": "" }), 0];
  },
  addNodeView() {
    return ReactNodeViewRenderer(CalloutView);
  },
});

/* ---------- Mermaid diagrams ---------- */

const prefersLight = () => {
  const t = document.documentElement.getAttribute("data-theme");
  return t ? t === "light" : window.matchMedia("(prefers-color-scheme: light)").matches;
};

function MermaidView({ node, updateAttributes, editor, selected }: ReactNodeViewProps) {
  const code = String(node.attrs.code ?? "");
  const box = useRef<HTMLDivElement>(null);
  const id = "mmd" + useId().replace(/\W/g, "");
  const [error, setError] = useState<string | null>(null);
  const editable = editor.isEditable;
  const [open, setOpen] = useState(false);

  // The diagram library is large, so it loads the first time a diagram is shown.
  useEffect(() => {
    let live = true;
    const t = window.setTimeout(async () => {
      try {
        const { default: mermaid } = await import("mermaid");
        mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: prefersLight() ? "default" : "dark" });
        await mermaid.parse(code);
        const { svg } = await mermaid.render(id, code);
        if (!live || !box.current) return;
        box.current.innerHTML = svg;
        setError(null);
      } catch (e) {
        document.getElementById("d" + id)?.remove();
        if (live) setError((e as Error).message?.split("\n")[0] ?? "This diagram has a syntax error");
      }
    }, 250);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [code, id]);

  return (
    <NodeViewWrapper className={"mermaid-block" + (selected ? " selected" : "")} data-drag-handle="">
      {editable && (
        <div className="mermaid-head" contentEditable={false}>
          <span>◇ Diagram</span>
          <button type="button" className="code-copy" onClick={() => setOpen((v) => !v)}>{open ? "Hide source" : "Edit source"}</button>
        </div>
      )}
      <div className={"mermaid-grid" + (open && editable ? " open" : "")} contentEditable={false}>
        {open && editable && (
          <textarea value={code} spellCheck={false} aria-label="Diagram source" onChange={(e) => updateAttributes({ code: e.target.value })} />
        )}
        <div className="mermaid-preview" ref={box} />
      </div>
      {error && <div className="mermaid-error" contentEditable={false}>{error}</div>}
    </NodeViewWrapper>
  );
}

export const Mermaid = Node.create({
  name: "mermaid",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return { code: { default: "", parseHTML: (el) => el.getAttribute("data-code") ?? "", renderHTML: (a) => ({ "data-code": a.code }) } };
  },
  parseHTML() {
    return [{ tag: "div[data-mermaid]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-mermaid": "" })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(MermaidView);
  },
});

/* ---------- images ---------- */

function ImageView({ node, updateAttributes, editor, selected }: ReactNodeViewProps) {
  const src = String(node.attrs.src ?? "");
  const [shown, setShown] = useState<string | null | undefined>(undefined);
  const [liveWidth, setLiveWidth] = useState<number | null>(null);
  const img = useRef<HTMLImageElement>(null);

  useEffect(() => {
    let live = true;
    void imageUrl(src).then((u) => live && setShown(u));
    return () => {
      live = false;
    };
  }, [src]);

  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startW = img.current?.getBoundingClientRect().width ?? 300;
    let w = startW;
    const move = (ev: PointerEvent) => {
      w = Math.max(80, Math.round(startW + ev.clientX - startX));
      setLiveWidth(w);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      updateAttributes({ width: w, height: null });
      setLiveWidth(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const width = liveWidth ?? (node.attrs.width as number | null) ?? undefined;
  return (
    <NodeViewWrapper className={"image-block" + (selected ? " selected" : "")}>
      {shown === null ? (
        <div className="image-missing" contentEditable={false}>This image hasn't synced to this device yet.</div>
      ) : (
        <span className="image-frame" style={{ width }} data-drag-handle="">
          <img ref={img} src={shown ?? undefined} alt={String(node.attrs.alt ?? "")} draggable={false} />
          {editor.isEditable && <span className="image-grip" onPointerDown={startResize} role="presentation" title="Drag to resize" />}
        </span>
      )}
    </NodeViewWrapper>
  );
}

export const NoteImage = Image.extend({
  addNodeView() {
    return ReactNodeViewRenderer(ImageView);
  },
}).configure({ inline: false, allowBase64: true });

/* ---------- @ problem mentions ---------- */

interface ProblemItem extends SuggestItem {
  id: string;
  label: string;
}

const ALL_ITEMS = SHEETS.flatMap((s) => s.items.map((it) => ({ id: it.id, label: it.title, where: s.short, group: it.section })));

function ProblemChip({ node }: ReactNodeViewProps) {
  const { state } = useStore();
  const id = String(node.attrs.id);
  const hit = lookupItem(id);
  const label = hit?.item.title ?? String(node.attrs.label ?? id);
  const status = state.progress[id]?.status ?? "todo";
  return (
    <NodeViewWrapper as="span" className="chip-wrap">
      <a className={"problem-chip s-" + status} href={hit ? url(`sheet/${hit.sheet.id}`) : undefined} contentEditable={false}>
        <span className="problem-dot" title={status} aria-label={status} />
        {label}
        <DiffPill d={hit?.item.diff} />
      </a>
    </NodeViewWrapper>
  );
}

export const ProblemMention = Mention.extend({
  addNodeView() {
    return ReactNodeViewRenderer(ProblemChip);
  },
}).configure({
  suggestion: {
    char: "@",
    allowSpaces: true,
    pluginKey: new PluginKey("problemMention"),
    items: ({ query }): ProblemItem[] =>
      ALL_ITEMS.map((it) => ({ it, s: query ? fuzzyScore(it.label, query) : 0 }))
        .filter((x) => x.s >= 0)
        .sort((a, b) => b.s - a.s)
        .slice(0, 8)
        .map(({ it }) => ({ key: it.id, id: it.id, label: it.label, title: it.label, hint: it.where })),
    command: ({ editor, range, props }) => {
      const item = props as unknown as ProblemItem;
      editor
        .chain()
        .focus()
        .insertContentAt(range, [{ type: "mention", attrs: { id: item.id, label: item.label } }, { type: "text", text: " " }])
        .run();
    },
    render: suggestRender<ProblemItem>("No matching problem"),
  },
});

/* ---------- [[ links between notes ---------- */

function NoteChip({ node }: ReactNodeViewProps) {
  const notes = useAllNotes();
  const id = String(node.attrs.id);
  const target = notes.find((n) => n.id === id);
  const gone = !target || !!target.deletedAt;
  return (
    <NodeViewWrapper as="span" className="chip-wrap">
      <a className={"note-chip" + (gone ? " gone" : "")} href={gone ? undefined : url(`notes/${id}`)} contentEditable={false}>
        {target?.title || String(node.attrs.label ?? "Untitled")}
      </a>
    </NodeViewWrapper>
  );
}

interface NoteItem extends SuggestItem {
  id: string;
  label: string;
  create?: boolean;
}

export const NoteLink = Mention.extend({
  name: "noteLink",
  addNodeView() {
    return ReactNodeViewRenderer(NoteChip);
  },
}).configure({
  suggestion: {
    char: "[[",
    allowSpaces: true,
    allowedPrefixes: null,
    pluginKey: new PluginKey("noteLink"),
    items: ({ query }): NoteItem[] => {
      const q = query.replace(/\]+$/, "").trim();
      const found = allNotesNow()
        .filter((n) => !n.deletedAt)
        .map((n) => ({ n, s: q ? fuzzyScore(n.title || "Untitled", q) : 0 }))
        .filter((x) => x.s >= 0)
        .sort((a, b) => b.s - a.s)
        .slice(0, 8)
        .map(({ n }) => ({ key: n.id, id: n.id, label: n.title || "Untitled", title: n.title || "Untitled", hint: n.folder }));
      if (q && !found.some((f) => f.title.toLowerCase() === q.toLowerCase())) found.push({ key: "new", id: "", label: q, title: `Create “${q}”`, hint: "new note" });
      return found;
    },
    command: ({ editor, range, props }) => {
      const item = props as unknown as NoteItem;
      const id = item.id || createNote({ title: item.label }).id;
      editor
        .chain()
        .focus()
        .insertContentAt(range, [{ type: "noteLink", attrs: { id, label: item.label } }, { type: "text", text: " " }])
        .run();
    },
    render: suggestRender<NoteItem>("Type a note title"),
  },
});

/* ---------- $…$ formulas as you type ---------- */

/** The math extension uses $$…$$ for inline formulas; this adds the familiar single-dollar form. */
export const DollarMath = Extension.create({
  name: "dollarMath",
  addInputRules() {
    const type = this.editor.schema.nodes.inlineMath;
    return [
      new InputRule({
        // No space just inside the dollars, so "$5 and $6" stays as text.
        find: /(?:^|\s)\$([^$\s](?:[^$\n]*[^$\s])?)\$$/,
        handler: ({ state, range, match }) => {
          const start = range.from + match[0].indexOf("$");
          state.tr.replaceWith(start, range.to, type.create({ latex: match[1] }));
        },
      }),
    ];
  },
});
