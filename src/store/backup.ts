import { strToU8, zipSync } from "fflate";
import { allImages, putImage } from "../notes/db";
import { blobToDataUrl, dataUrlToBlob } from "../notes/images";
import { noteFileName, noteToMarkdown } from "../notes/markdown";
import { allNotesNow, mergeRemote, startNotes } from "../notes/store";
import type { Note } from "../notes/types";
import { saveFile } from "../platform";
import { today } from "./dates";
import { normalize } from "./store";
import type { State } from "./types";

interface BackupImage {
  id: string;
  data: string;
  width: number;
  height: number;
}

/** Your progress and journal, plus your notes and their images, in one file. */
export interface FullBackup extends State {
  notes: Note[];
  images: BackupImage[];
}

const save = (blob: Blob, name: string) => saveFile(name, blob);

export async function buildBackup(state: State): Promise<FullBackup> {
  await startNotes();
  const images = await Promise.all((await allImages()).map(async (i) => ({ id: i.id, data: await blobToDataUrl(i.blob), width: i.width, height: i.height })));
  return { ...state, notes: allNotesNow(), images };
}

/** Downloads everything as a JSON file you can restore later. */
export async function downloadBackup(state: State) {
  save(new Blob([JSON.stringify(await buildBackup(state), null, 2)], { type: "application/json" }), `cupcake-coffee-icecream-${today()}.json`);
}

/**
 * Reads a backup. Progress replaces what's here; notes are merged, keeping whichever copy of each is newer.
 * Older backups have no notes, so restoring one leaves your notes alone.
 */
export async function restoreBackup(raw: unknown): Promise<State> {
  const state = normalize(raw);
  const r = raw as Partial<FullBackup>;
  await startNotes();
  for (const n of Array.isArray(r.notes) ? r.notes : []) {
    if (n && typeof n.id === "string" && n.doc) await mergeRemote({ ...n, updatedAt: Number(n.updatedAt) || 0 }, true);
  }
  for (const i of Array.isArray(r.images) ? r.images : []) {
    if (i && typeof i.data === "string" && i.data.startsWith("data:image/")) await putImage({ id: i.id, blob: await dataUrlToBlob(i.data), width: i.width, height: i.height, dirty: true });
  }
  return state;
}

/** Each note as a Markdown file, keeping folders, keyed by path. */
export function notesAsFiles(notes: Note[]): Record<string, string> {
  const files: Record<string, string> = {};
  notes
    .filter((n) => !n.deletedAt)
    .forEach((n) => {
      const dir = n.folder.split("/").filter(Boolean).map(noteFileName).join("/");
      const base = (dir ? dir + "/" : "") + noteFileName(n.title);
      let path = base + ".md";
      for (let i = 2; path in files; i++) path = `${base} ${i}.md`;
      files[path] = noteToMarkdown(n);
    });
  return files;
}

/** Downloads every note as .md files in a zip. */
export async function downloadNotesZip() {
  await startNotes();
  const files = Object.fromEntries(Object.entries(notesAsFiles(allNotesNow())).map(([k, v]) => [k, strToU8(v)]));
  const zipped = zipSync(files);
  save(new Blob([zipped.buffer as ArrayBuffer], { type: "application/zip" }), `cci-notes-${today()}.zip`);
}
