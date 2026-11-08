import { IMAGE_SCHEME, type NoteNode } from "./types";

const BLOCKS = new Set(["paragraph", "heading", "codeBlock", "listItem", "taskItem", "blockquote", "callout", "detailsSummary", "tableRow", "mermaid", "blockMath"]);

/** Every word in a note, including code, formulas and diagram source, so search finds all of it. */
export function plainText(node: NoteNode | undefined): string {
  if (!node) return "";
  const parts: string[] = [];
  const walk = (n: NoteNode) => {
    if (n.text) parts.push(n.text);
    if (n.type === "mention" || n.type === "noteLink") parts.push(String(n.attrs?.label ?? ""));
    if (n.type === "inlineMath" || n.type === "blockMath") parts.push(String(n.attrs?.latex ?? ""));
    if (n.type === "mermaid") parts.push(String(n.attrs?.code ?? ""));
    if (n.type === "hardBreak") parts.push("\n");
    n.content?.forEach(walk);
    if (n.type && BLOCKS.has(n.type)) parts.push("\n");
  };
  walk(node);
  return parts.join("").replace(/\n{3,}/g, "\n\n").trim();
}

export const countWords = (text: string) => (text.match(/\S+/g) ?? []).length;

/** At about 200 words a minute, never less than a minute. */
export const readingMinutes = (words: number) => Math.max(1, Math.round(words / 200));

/** Links a note makes: other notes through [[ ]], sheet items through @. */
export function extractLinks(doc: NoteNode | undefined) {
  const notes = new Set<string>();
  const items = new Set<string>();
  const walk = (n: NoteNode) => {
    if (n.type === "noteLink" && n.attrs?.id) notes.add(String(n.attrs.id));
    if (n.type === "mention" && n.attrs?.id) items.add(String(n.attrs.id));
    n.content?.forEach(walk);
  };
  if (doc) walk(doc);
  return { noteLinks: [...notes], itemLinks: [...items] };
}

/** Ids of the images stored for a note. */
export function imageIds(doc: NoteNode | undefined): string[] {
  const out: string[] = [];
  const walk = (n: NoteNode) => {
    const src = n.type === "image" ? String(n.attrs?.src ?? "") : "";
    if (src.startsWith(IMAGE_SCHEME)) out.push(src.slice(IMAGE_SCHEME.length));
    n.content?.forEach(walk);
  };
  if (doc) walk(doc);
  return out;
}

export const isEmptyDoc = (doc: NoteNode | undefined) => !plainText(doc) && imageIds(doc).length === 0;

/** The snippet of `text` around the first match of any search term. */
export function snippet(text: string, terms: string[], size = 120): string {
  const lower = text.toLowerCase();
  const at = terms.map((t) => lower.indexOf(t.toLowerCase())).filter((i) => i >= 0).sort((a, b) => a - b)[0] ?? 0;
  const start = Math.max(0, at - 30);
  return (start ? "…" : "") + text.slice(start, start + size).replace(/\s+/g, " ").trim() + (start + size < text.length ? "…" : "");
}
