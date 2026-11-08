import type { Editor } from "@tiptap/core";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from "@tiptap/react";
import bash from "highlight.js/lib/languages/bash";
import cpp from "highlight.js/lib/languages/cpp";
import go from "highlight.js/lib/languages/go";
import java from "highlight.js/lib/languages/java";
import javascript from "highlight.js/lib/languages/javascript";
import python from "highlight.js/lib/languages/python";
import sql from "highlight.js/lib/languages/sql";
import { createLowlight } from "lowlight";
import { useState } from "react";

export const LANGUAGES = [
  { id: "cpp", label: "C++" },
  { id: "java", label: "Java" },
  { id: "python", label: "Python" },
  { id: "javascript", label: "JavaScript" },
  { id: "sql", label: "SQL" },
  { id: "go", label: "Go" },
  { id: "bash", label: "Bash" },
  { id: "plaintext", label: "Plain text" },
];

const lowlight = createLowlight({ bash, cpp, go, java, javascript, python, sql });

const INDENT = "    ";
const PAIRS: Record<string, string> = { "(": ")", "[": "]", "{": "}", '"': '"', "'": "'", "`": "`" };
const CLOSERS = new Set(Object.values(PAIRS));
const QUOTES = new Set(['"', "'", "`"]);

function CodeBlockView({ node, updateAttributes, editor }: ReactNodeViewProps) {
  const [copied, setCopied] = useState(false);
  const lines = node.textContent.split("\n").length;
  const language = (node.attrs.language as string | null) ?? "plaintext";
  const filename = (node.attrs.filename as string | null) ?? "";
  return (
    <NodeViewWrapper className="code-block">
      <div className="code-head" contentEditable={false}>
        <input
          type="text"
          className="code-file"
          value={filename}
          placeholder="filename or label"
          aria-label="File name or label"
          disabled={!editor.isEditable}
          onChange={(e) => updateAttributes({ filename: e.target.value || null })}
        />
        <select value={language} aria-label="Language" disabled={!editor.isEditable} onChange={(e) => updateAttributes({ language: e.target.value })}>
          {LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
        </select>
        <button
          type="button"
          className="code-copy"
          onClick={() => {
            void navigator.clipboard.writeText(node.textContent).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1400);
            });
          }}
        >
          {copied ? "Copied ✓" : "Copy"}
        </button>
      </div>
      <div className="code-body">
        <div className="code-lines" contentEditable={false} aria-hidden="true">
          {Array.from({ length: lines }, (_, i) => <span key={i}>{i + 1}</span>)}
        </div>
        <pre spellCheck={false}>
          <NodeViewContent<"code"> as="code" className={`hljs language-${language}`} />
        </pre>
      </div>
    </NodeViewWrapper>
  );
}

/** Indents or un-indents every line the selection touches. */
function shiftLines(editor: Editor, dir: 1 | -1) {
  const { state, view } = editor;
  const { $from, from, to, empty } = state.selection;
  const start = $from.start();
  const text = $from.parent.textContent;
  if (empty && dir === 1) {
    view.dispatch(state.tr.insertText(INDENT));
    return true;
  }
  const lineStarts: number[] = [];
  for (let i = 0, at = 0; i <= text.length; i++) {
    if (i === text.length || text[i] === "\n") {
      if (start + i >= from && start + at <= to) lineStarts.push(at);
      at = i + 1;
    }
  }
  const tr = state.tr;
  [...lineStarts].reverse().forEach((at) => {
    if (dir === 1) tr.insertText(INDENT, start + at);
    else {
      const spaces = /^ {1,4}/.exec(text.slice(at))?.[0].length ?? 0;
      if (spaces) tr.delete(start + at, start + at + spaces);
    }
  });
  view.dispatch(tr);
  return true;
}

/** Backspace between an empty pair removes both halves. */
function deletePair(editor: Editor) {
  const { state, view } = editor;
  const { $from, empty, from } = state.selection;
  if (!empty || $from.parent.type.name !== "codeBlock") return false;
  const before = state.doc.textBetween(Math.max($from.start(), from - 1), from);
  const after = state.doc.textBetween(from, Math.min($from.end(), from + 1));
  if (!before || PAIRS[before] !== after) return false;
  view.dispatch(state.tr.delete(from - 1, from + 1));
  return true;
}

const brackets = new Plugin({
  key: new PluginKey("codeBrackets"),
  props: {
    handleTextInput(view, from, to, text) {
      const { state } = view;
      const { $from } = state.selection;
      if ($from.parent.type.name !== "codeBlock" || text.length !== 1) return false;
      const next = state.doc.textBetween(to, Math.min($from.end(), to + 1));
      // Typing a closer that's already there steps over it.
      if (from === to && CLOSERS.has(text) && next === text) {
        view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, to + 1)));
        return true;
      }
      const close = PAIRS[text];
      if (!close) return false;
      if (from !== to) {
        const tr = state.tr.insertText(close, to).insertText(text, from);
        view.dispatch(tr.setSelection(TextSelection.create(tr.doc, from + 1, to + 1)));
        return true;
      }
      const prev = state.doc.textBetween(Math.max($from.start(), from - 1), from);
      // Don't pair an apostrophe in "don't", or before a word.
      if (QUOTES.has(text) && /\w/.test(prev)) return false;
      if (/\w/.test(next)) return false;
      const tr = state.tr.insertText(text + close, from, to);
      view.dispatch(tr.setSelection(TextSelection.create(tr.doc, from + 1)));
      return true;
    },
  },
});

export const CodeBlock = CodeBlockLowlight.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      filename: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-filename"),
        renderHTML: (a) => (a.filename ? { "data-filename": a.filename } : {}),
      },
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(CodeBlockView);
  },
  addKeyboardShortcuts() {
    const inherited = this.parent?.() ?? {};
    const inCode = () => this.editor.isActive("codeBlock");
    return {
      ...inherited,
      Tab: () => inCode() && shiftLines(this.editor, 1),
      "Shift-Tab": () => inCode() && shiftLines(this.editor, -1),
      Backspace: (props) => deletePair(this.editor) || (inherited.Backspace?.(props) ?? false),
    };
  },
  addProseMirrorPlugins() {
    return [...(this.parent?.() ?? []), brackets];
  },
}).configure({ lowlight, defaultLanguage: "cpp" });
