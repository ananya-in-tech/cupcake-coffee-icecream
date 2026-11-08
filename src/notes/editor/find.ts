import { Extension } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    find: {
      setFindTerm: (term: string) => ReturnType;
      findStep: (by: 1 | -1) => ReturnType;
      replaceCurrent: (text: string) => ReturnType;
      replaceEvery: (text: string) => ReturnType;
    };
  }
  interface Storage {
    find: FindStorage;
  }
}

interface Match {
  from: number;
  to: number;
}

interface FindStorage {
  term: string;
  matches: Match[];
  index: number;
}

const key = new PluginKey("find");

/** Every place `term` appears, ignoring case. Works across bold and other marks within a block. */
function search(doc: PMNode, term: string): Match[] {
  const out: Match[] = [];
  if (!term) return out;
  const needle = term.toLowerCase();
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    // One character per inline leaf keeps offsets in step with document positions.
    const text = node.textBetween(0, node.content.size, undefined, "￼").toLowerCase();
    for (let i = text.indexOf(needle); i >= 0; i = text.indexOf(needle, i + needle.length)) {
      out.push({ from: pos + 1 + i, to: pos + 1 + i + needle.length });
    }
    return false;
  });
  return out;
}

/** Find and replace inside a note. Matches are shown as decorations, so searching never changes the document. */
export const FindReplace = Extension.create<object, FindStorage>({
  name: "find",
  addStorage() {
    return { term: "", matches: [], index: 0 };
  },
  addCommands() {
    const refresh = (doc: PMNode, s: FindStorage) => {
      s.matches = search(doc, s.term);
      if (s.index >= s.matches.length) s.index = 0;
    };
    const reveal = (s: FindStorage, tr: import("@tiptap/pm/state").Transaction) => {
      const m = s.matches[s.index];
      if (m) tr.setSelection(TextSelection.create(tr.doc, m.from, m.to)).scrollIntoView();
    };
    return {
      setFindTerm:
        (term) =>
        ({ tr, dispatch, state }) => {
          const s = this.storage;
          s.term = term;
          s.index = 0;
          refresh(state.doc, s);
          if (dispatch) tr.setMeta(key, true);
          return true;
        },
      findStep:
        (by) =>
        ({ tr, dispatch }) => {
          const s = this.storage;
          if (!s.matches.length) return false;
          s.index = (s.index + by + s.matches.length) % s.matches.length;
          if (dispatch) {
            reveal(s, tr);
            tr.setMeta(key, true);
          }
          return true;
        },
      replaceCurrent:
        (text) =>
        ({ tr, dispatch }) => {
          const s = this.storage;
          const m = s.matches[s.index];
          if (!m) return false;
          if (dispatch) {
            tr.insertText(text, m.from, m.to);
            refresh(tr.doc, s);
            reveal(s, tr);
            tr.setMeta(key, true);
          }
          return true;
        },
      replaceEvery:
        (text) =>
        ({ tr, dispatch }) => {
          const s = this.storage;
          if (!s.matches.length) return false;
          if (dispatch) {
            // From the end, so earlier positions stay valid.
            [...s.matches].reverse().forEach((m) => tr.insertText(text, m.from, m.to));
            refresh(tr.doc, s);
            tr.setMeta(key, true);
          }
          return true;
        },
    };
  },
  addProseMirrorPlugins() {
    const s = this.storage;
    return [
      new Plugin({
        key,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, old) {
            if (!tr.docChanged && !tr.getMeta(key)) return old;
            if (tr.docChanged) s.matches = search(tr.doc, s.term);
            return DecorationSet.create(
              tr.doc,
              s.matches.map((m, i) => Decoration.inline(m.from, m.to, { class: i === s.index ? "find-hit current" : "find-hit" }))
            );
          },
        },
        props: {
          decorations(state) {
            return this.getState(state);
          },
        },
      }),
    ];
  },
});
