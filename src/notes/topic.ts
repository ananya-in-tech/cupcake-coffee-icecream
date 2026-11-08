import { sheetById } from "../data";
import { navigate } from "../router";
import { tagLabel } from "../store/focus";
import type { FocusTag } from "../store/types";
import { allNotesNow, createNote, startNotes } from "./store";

/** Opens the note for a focus topic in focus mode, making it the first time. */
export async function openTopicNotes(tag: FocusTag) {
  await startNotes();
  const sheet = tag.sheetId ? sheetById(tag.sheetId) : undefined;
  const title = tag.category ?? sheet?.title ?? tagLabel(tag);
  const folder = sheet?.short ?? "";
  const found = allNotesNow().find((n) => !n.deletedAt && !n.itemId && n.title === title && n.folder === folder);
  const note = found ?? createNote({ title, folder });
  navigate(`notes/${note.id}/focus`);
}
