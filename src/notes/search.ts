import MiniSearch from "minisearch";
import type { Note } from "./types";

export interface Hit {
  note: Note;
  terms: string[];
}

let indexed: Note[] | null = null;
let index: MiniSearch<Note> | null = null;

function build(list: Note[]) {
  if (indexed === list && index) return index;
  index = new MiniSearch<Note>({
    fields: ["title", "text", "tagText", "folder"],
    extractField: (doc, field) => (field === "tagText" ? doc.tags.join(" ") : (doc as unknown as Record<string, string>)[field]),
    // Keep symbols that matter in code, so "unordered_map" or "dp[i]" still match.
    tokenize: (text) => text.toLowerCase().split(/[\s,;:()[\]{}<>"'`=+*/\\|!?]+/).filter(Boolean),
    searchOptions: { prefix: true, fuzzy: 0.15, boost: { title: 3, tagText: 2 }, combineWith: "AND" },
  });
  index.addAll(list);
  indexed = list;
  return index;
}

/** Full-text search over titles, tags, folders and everything inside notes, including code blocks. */
export function searchNotes(list: Note[], query: string, limit = 50): Hit[] {
  const q = query.trim();
  if (!q) return [];
  const live = list.filter((n) => !n.deletedAt);
  const byId = new Map(live.map((n) => [n.id, n]));
  return build(list)
    .search(q)
    .flatMap((r) => {
      const note = byId.get(r.id as string);
      return note ? [{ note, terms: r.terms }] : [];
    })
    .slice(0, limit);
}
