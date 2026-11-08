import { Details, DetailsContent, DetailsSummary } from "@tiptap/extension-details";
import FileHandler from "@tiptap/extension-file-handler";
import Highlight from "@tiptap/extension-highlight";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import Mathematics from "@tiptap/extension-mathematics";
import { TableKit } from "@tiptap/extension-table";
import { TableOfContents, getHierarchicalIndexes } from "@tiptap/extension-table-of-contents";
import { Color, TextStyle } from "@tiptap/extension-text-style";
import Typography from "@tiptap/extension-typography";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import type { Extensions, Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { storeImage } from "../images";
import { CodeBlock } from "./CodeBlock";
import { FindReplace } from "./find";
import { Callout, DollarMath, Mermaid, NoteImage, NoteLink, ProblemMention } from "./nodes";
import { SlashMenu, type EditorHooks } from "./slash";

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];

export async function insertImages(editor: Editor, files: File[], pos?: number) {
  for (const file of files) {
    if (!IMAGE_TYPES.includes(file.type)) continue;
    const { src } = await storeImage(file);
    const content = { type: "image", attrs: { src, alt: file.name } };
    if (pos === undefined) editor.chain().focus().insertContent(content).run();
    else editor.chain().focus().insertContentAt(pos, content).run();
  }
}

export function buildExtensions(hooks: EditorHooks): Extensions {
  const openMath = (kind: "inline" | "block", latex: string, pos: number) => {
    const editor = hooks.editor();
    if (editor?.isEditable) hooks.editMath(editor, kind, latex, pos);
  };
  return [
    StarterKit.configure({
      codeBlock: false,
      link: { openOnClick: false, autolink: true, defaultProtocol: "https", HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" } },
      dropcursor: { width: 3, class: "drop-line" },
    }),
    TextStyle,
    Color,
    Highlight.configure({ multicolor: true }),
    // Fractions and × would change things like "1/2" and "2*3" in interview notes, so those rules stay off.
    Typography.configure({ oneHalf: false, oneQuarter: false, threeQuarters: false, multiplication: false, superscriptTwo: false, superscriptThree: false, copyright: false, registeredTrademark: false, trademark: false, servicemark: false }),
    TaskList,
    TaskItem.configure({ nested: true }),
    TableKit.configure({ table: { resizable: true, allowTableNodeSelection: true } }),
    NoteImage,
    FileHandler.configure({
      allowedMimeTypes: IMAGE_TYPES,
      onDrop: (editor, files, pos) => void insertImages(editor, files, pos),
      onPaste: (editor, files) => void insertImages(editor, files),
    }),
    CodeBlock,
    Callout,
    Details.configure({ persist: true, HTMLAttributes: { class: "toggle" } }),
    DetailsSummary,
    DetailsContent,
    Mathematics.configure({
      katexOptions: { throwOnError: false, trust: false },
      inlineOptions: { onClick: (node, pos) => openMath("inline", node.attrs.latex, pos) },
      blockOptions: { onClick: (node, pos) => openMath("block", node.attrs.latex, pos) },
    }),
    DollarMath,
    Mermaid,
    ProblemMention,
    NoteLink,
    SlashMenu.configure({ hooks }),
    FindReplace,
    Placeholder.configure({
      includeChildren: true,
      placeholder: ({ node }) => {
        if (node.type.name === "heading") return "Heading";
        if (node.type.name === "detailsSummary") return "Toggle title";
        if (node.type.name === "paragraph") return "Type / for commands…";
        return "";
      },
    }),
    CharacterCount,
    TableOfContents.configure({ getIndex: getHierarchicalIndexes, onUpdate: (items) => hooks.onToc(items) }),
  ];
}
