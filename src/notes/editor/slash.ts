import { Extension, type Editor, type Range } from "@tiptap/core";
import { PluginKey } from "@tiptap/pm/state";
import Suggestion from "@tiptap/suggestion";
import { CALLOUTS, TEMPLATES, callout, type CalloutKind } from "../templates";
import { fuzzyScore, suggestRender, type SuggestItem } from "./suggest";

export interface EditorHooks {
  /** The editor these hooks belong to, once it exists. */
  editor: () => Editor | null;
  /** Opens the file picker for an image. */
  pickImage: (editor: Editor) => void;
  /** Opens the formula dialog for a new or existing formula. */
  editMath: (editor: Editor, kind: "inline" | "block", latex: string, pos?: number) => void;
  onToc: (items: unknown) => void;
}

export interface SlashItem extends SuggestItem {
  keywords?: string;
  run: (editor: Editor, range: Range) => void;
}

const block = (fn: (e: Editor) => void) => (editor: Editor, range: Range) => {
  editor.chain().focus().deleteRange(range).run();
  fn(editor);
};

export function slashItems(hooks: EditorHooks): SlashItem[] {
  const items: SlashItem[] = [
    { key: "p", title: "Text", icon: "¶", group: "Basic", run: block((e) => e.chain().focus().setParagraph().run()) },
    ...([1, 2, 3] as const).map((level) => ({
      key: "h" + level,
      title: `Heading ${level}`,
      icon: "H" + level,
      group: "Basic",
      keywords: "title",
      run: block((e) => e.chain().focus().setHeading({ level }).run()),
    })),
    { key: "ul", title: "Bullet list", icon: "•", group: "Basic", keywords: "unordered", run: block((e) => e.chain().focus().toggleBulletList().run()) },
    { key: "ol", title: "Numbered list", icon: "1.", group: "Basic", keywords: "ordered", run: block((e) => e.chain().focus().toggleOrderedList().run()) },
    { key: "todo", title: "Checklist", icon: "☑", group: "Basic", keywords: "task todo", run: block((e) => e.chain().focus().toggleTaskList().run()) },
    { key: "quote", title: "Quote", icon: "❝", group: "Basic", keywords: "blockquote", run: block((e) => e.chain().focus().toggleBlockquote().run()) },
    { key: "hr", title: "Divider", icon: "—", group: "Basic", keywords: "rule line", run: block((e) => e.chain().focus().setHorizontalRule().run()) },
    { key: "code", title: "Code block", icon: "</>", group: "Blocks", keywords: "snippet", run: block((e) => e.chain().focus().setCodeBlock({ language: "cpp" }).run()) },
    { key: "table", title: "Table", icon: "▦", group: "Blocks", keywords: "grid", run: block((e) => e.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()) },
    { key: "image", title: "Image", icon: "🖼", group: "Blocks", keywords: "picture photo upload", run: block((e) => hooks.pickImage(e)) },
    { key: "toggle", title: "Toggle", icon: "▸", group: "Blocks", keywords: "collapsible details hide answer", run: block((e) => e.chain().focus().setDetails().run()) },
    { key: "math", title: "Formula", icon: "∑", hint: "inline", group: "Blocks", keywords: "math katex latex", run: block((e) => hooks.editMath(e, "inline", "")) },
    { key: "mathblock", title: "Formula block", icon: "∑", group: "Blocks", keywords: "math katex latex", run: block((e) => hooks.editMath(e, "block", "")) },
    {
      key: "mermaid",
      title: "Diagram",
      icon: "◇",
      hint: "Mermaid",
      group: "Blocks",
      keywords: "mermaid flowchart chart graph sequence state tree",
      run: block((e) => e.chain().focus().insertContent({ type: "mermaid", attrs: { code: "flowchart TD\n  A[Start] --> B{Choice}\n  B -->|Yes| C[Done]\n  B -->|No| A" } }).run()),
    },
    ...(Object.keys(CALLOUTS) as CalloutKind[]).map((kind) => ({
      key: "callout-" + kind,
      title: CALLOUTS[kind].label,
      icon: CALLOUTS[kind].icon,
      group: "Callouts",
      keywords: "callout note",
      run: block((e) => e.chain().focus().insertContent(callout(kind)).run()),
    })),
    ...TEMPLATES.map((t) => ({
      key: "template-" + t.id,
      title: t.label,
      hint: "template",
      icon: "▤",
      group: "Templates",
      keywords: `template ${t.id}`,
      run: block((e) => e.chain().focus().insertContent(t.content).run()),
    })),
  ];
  return items;
}

/** Items for what's typed after the slash, best match first and grouped when nothing is typed. */
export function filterSlash(items: SlashItem[], query: string): SlashItem[] {
  if (!query.trim()) return items;
  return items
    .map((it) => ({ it, s: Math.max(fuzzyScore(it.title, query), fuzzyScore(`${it.keywords ?? ""} ${it.title}`, query) - 5) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => b.s - a.s)
    .map((x) => ({ ...x.it, group: undefined }));
}

export const SlashMenu = Extension.create<{ hooks: EditorHooks }>({
  name: "slashMenu",
  addOptions() {
    return { hooks: { editor: () => null, pickImage: () => {}, editMath: () => {}, onToc: () => {} } };
  },
  addProseMirrorPlugins() {
    const all = slashItems(this.options.hooks);
    return [
      Suggestion<SlashItem, SlashItem>({
        editor: this.editor,
        pluginKey: new PluginKey("slashMenu"),
        char: "/",
        allowSpaces: true,
        allow: ({ state, range }) => state.doc.resolve(range.from).parent.type.name !== "codeBlock",
        items: ({ query }) => filterSlash(all, query),
        command: ({ editor, range, props }) => props.run(editor, range),
        render: suggestRender<SlashItem>(),
      }),
    ];
  },
});
