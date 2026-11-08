import { CALLOUTS, type CalloutKind } from "./templates";
import { plainText } from "./text";
import type { Note, NoteNode } from "./types";

export interface CardDraft {
  source: string;
  front: string;
  back: string;
}

/** Cards are stored with your synced progress, so keep each side short. */
const MAX_SIDE = 1500;

/** A small stable hash, so the same block always maps to the same card. */
function hash(s: string) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/**
 * Finds the blocks in a note that make good cards.
 * A toggle asks its summary and answers with its hidden content. A callout asks "what's the insight / edge case / … for this note?".
 */
export function cardsFromNote(note: Pick<Note, "title" | "doc">): CardDraft[] {
  const out = new Map<string, CardDraft>();
  const add = (key: string, front: string, back: string) => {
    if (!front.trim() || !back.trim()) return;
    const source = hash(key);
    out.set(source, { source, front: front.trim().slice(0, MAX_SIDE), back: back.trim().slice(0, MAX_SIDE) });
  };
  const walk = (n: NoteNode) => {
    if (n.type === "details") {
      const summary = n.content?.find((c) => c.type === "detailsSummary");
      const body = n.content?.find((c) => c.type === "detailsContent");
      const front = plainText(summary);
      add("toggle:" + front, front, plainText(body));
      return;
    }
    if (n.type === "callout") {
      const c = CALLOUTS[n.attrs?.kind as CalloutKind] ?? CALLOUTS.insight;
      const back = plainText(n);
      add(`callout:${n.attrs?.kind}:${back.slice(0, 60)}`, `${c.icon} ${c.label}: ${note.title || "Untitled"}`, back);
      return;
    }
    n.content?.forEach(walk);
  };
  walk(note.doc);
  return [...out.values()];
}
