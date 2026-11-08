import { CALLOUTS, type CalloutKind } from "./templates";
import type { Note, NoteNode } from "./types";

/**
 * Turns a note into Markdown. Written by hand instead of going through the editor so every custom block
 * (callouts, toggles, diagrams, math) has a sensible form, and so "export everything" needs no editor open.
 */
function inline(nodes: NoteNode[] = []): string {
  return nodes
    .map((n) => {
      if (n.type === "hardBreak") return "  \n";
      if (n.type === "mention") return `@${n.attrs?.label ?? n.attrs?.id ?? ""}`;
      if (n.type === "noteLink") return `[[${n.attrs?.label ?? n.attrs?.id ?? ""}]]`;
      if (n.type === "inlineMath") return `$${n.attrs?.latex ?? ""}$`;
      let t = n.text ?? "";
      const marks = n.marks ?? [];
      const has = (m: string) => marks.some((x) => x.type === m);
      if (has("code")) return "`" + t + "`";
      if (has("bold")) t = `**${t}**`;
      if (has("italic")) t = `*${t}*`;
      if (has("strike")) t = `~~${t}~~`;
      if (has("highlight")) t = `==${t}==`;
      const link = marks.find((x) => x.type === "link");
      if (link) t = `[${t}](${link.attrs?.href ?? ""})`;
      return t;
    })
    .join("");
}

const indent = (s: string, by: string) => s.split("\n").map((l, i) => (i && l ? by + l : l)).join("\n");
const quote = (s: string) => s.split("\n").map((l) => (l ? "> " + l : ">")).join("\n");

function list(nodes: NoteNode[] = [], marker: (i: number, n: NoteNode) => string): string {
  return nodes
    .map((item, i) => {
      const m = marker(i, item);
      return m + indent(blocks(item.content, "\n"), " ".repeat(m.length));
    })
    .join("\n");
}

function table(n: NoteNode): string {
  const rows = (n.content ?? []).map((r) => (r.content ?? []).map((c) => blocks(c.content, " ").replace(/\n/g, " ").replace(/\|/g, "\\|")));
  if (!rows.length) return "";
  const line = (cells: string[]) => `| ${cells.join(" | ")} |`;
  return [line(rows[0]), line(rows[0].map(() => "---")), ...rows.slice(1).map(line)].join("\n");
}

function block(n: NoteNode): string {
  switch (n.type) {
    case "paragraph":
      return inline(n.content);
    case "heading":
      return "#".repeat(n.attrs?.level ?? 1) + " " + inline(n.content);
    case "bulletList":
      return list(n.content, () => "- ");
    case "orderedList":
      return list(n.content, (i) => `${(n.attrs?.start ?? 1) + i}. `);
    case "taskList":
      return list(n.content, (_, item) => `- [${item.attrs?.checked ? "x" : " "}] `);
    case "blockquote":
      return quote(blocks(n.content));
    case "horizontalRule":
      return "---";
    case "codeBlock": {
      const code = (n.content ?? []).map((c) => c.text ?? "").join("");
      const name = n.attrs?.filename ? ` title="${n.attrs.filename}"` : "";
      return "```" + (n.attrs?.language ?? "") + name + "\n" + code + "\n```";
    }
    case "image":
      return `![${n.attrs?.alt ?? ""}](${n.attrs?.src ?? ""})`;
    case "table":
      return table(n);
    case "callout": {
      const c = CALLOUTS[n.attrs?.kind as CalloutKind] ?? CALLOUTS.insight;
      return quote(`**${c.icon} ${c.label}**\n\n${blocks(n.content)}`);
    }
    case "details": {
      const [summary, ...rest] = n.content ?? [];
      return `<details>\n<summary>${inline(summary?.content)}</summary>\n\n${rest.map((r) => blocks(r.content)).join("\n\n")}\n\n</details>`;
    }
    case "blockMath":
      return `$$\n${n.attrs?.latex ?? ""}\n$$`;
    case "mermaid":
      return "```mermaid\n" + (n.attrs?.code ?? "") + "\n```";
    default:
      return n.content ? blocks(n.content) : "";
  }
}

function blocks(nodes: NoteNode[] = [], sep = "\n\n"): string {
  return nodes.map(block).join(sep);
}

export function noteToMarkdown(note: Pick<Note, "title" | "doc" | "tags">): string {
  const tags = note.tags.length ? `\n\nTags: ${note.tags.map((t) => "#" + t).join(" ")}` : "";
  return `# ${note.title || "Untitled"}${tags}\n\n${blocks(note.doc.content).trim()}\n`;
}

/** A file name that's safe on every system. */
export const noteFileName = (title: string) => (title.replace(/[\\/:*?"<>|#\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Untitled");
