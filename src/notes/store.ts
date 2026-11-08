import { useSyncExternalStore } from "react";
import * as db from "./db";
import { countWords, extractLinks, isEmptyDoc, plainText } from "./text";
import { EMPTY_DOC, type Note, type NoteNode, type NoteVersion } from "./types";

/** New snapshots are at least this far apart, so autosave doesn't record every pause in typing. */
const SNAPSHOT_GAP = 2 * 60_000;
const MAX_VERSIONS = 50;

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

let notes = new Map<string, Note>();
let snapshot: Note[] = [];
let ready = false;
let starting: Promise<void> | null = null;
const listeners = new Set<() => void>();
const lastSnapshotAt = new Map<string, number>();

// Other tabs open at the same time hear about saves here.
let channel: BroadcastChannel | null = null;

function publish() {
  snapshot = [...notes.values()].sort((a, b) => b.updatedAt - a.updatedAt);
  listeners.forEach((l) => l());
}

async function reload() {
  const all = await db.allNotes();
  notes = new Map(all.map((n) => [n.id, n]));
  ready = true;
  publish();
}

/** Loads notes from IndexedDB. Safe to call more than once. */
export function startNotes() {
  return (starting ??= (() => {
    channel = new BroadcastChannel("cci-notes");
    channel.onmessage = () => void reload();
    return reload().catch(() => {
      ready = true;
      publish();
    });
  })());
}

const subscribe = (l: () => void) => {
  void startNotes();
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** Every note, trashed ones included, newest first. */
export const useAllNotes = () => useSyncExternalStore(subscribe, () => snapshot);
export const useNotesReady = () => useSyncExternalStore(subscribe, () => ready);
export const liveNotes = (list: Note[]) => list.filter((n) => !n.deletedAt);
export const allNotesNow = () => snapshot;
export const getNote = (id: string) => notes.get(id);
export const noteForItem = (list: Note[], itemId: string) => list.find((n) => n.itemId === itemId && !n.deletedAt);

/** The notes that link here with [[ ]]. */
export const backlinksOf = (list: Note[], id: string) => list.filter((n) => !n.deletedAt && n.id !== id && n.noteLinks.includes(id));

function write(n: Note) {
  notes.set(n.id, n);
  publish();
  return db.putNote(n).then(() => channel?.postMessage(n.id));
}

export function createNote(init: Partial<Pick<Note, "title" | "doc" | "folder" | "tags" | "itemId" | "pinned">> = {}): Note {
  const now = Date.now();
  const doc = init.doc ?? EMPTY_DOC;
  const text = plainText(doc);
  const note: Note = {
    id: uid(),
    title: init.title ?? "",
    doc,
    text,
    folder: init.folder ?? "",
    tags: init.tags ?? [],
    pinned: init.pinned ?? false,
    itemId: init.itemId,
    ...extractLinks(doc),
    words: countWords(text),
    createdAt: now,
    updatedAt: now,
    dirty: true,
  };
  void write(note);
  return note;
}

/** Saves a change to a note's content or details. */
export async function saveNote(id: string, patch: Partial<Pick<Note, "title" | "doc" | "folder" | "tags" | "pinned">>) {
  const old = notes.get(id);
  if (!old) return;
  const next: Note = { ...old, ...patch, updatedAt: Date.now(), dirty: true };
  if (patch.doc) {
    next.text = plainText(patch.doc);
    next.words = countWords(next.text);
    Object.assign(next, extractLinks(patch.doc));
    await maybeSnapshot(old);
  }
  await write(next);
}

/** Keeps the note as it stood before this change. */
async function maybeSnapshot(n: Note, force = false) {
  const now = Date.now();
  if (!force && now - (lastSnapshotAt.get(n.id) ?? 0) < SNAPSHOT_GAP) return;
  if (isEmptyDoc(n.doc)) return;
  lastSnapshotAt.set(n.id, now);
  await db.putVersion({ id: uid(), noteId: n.id, at: n.updatedAt, title: n.title, doc: n.doc, words: n.words });
  const all = await db.versionsOf(n.id);
  await Promise.all(all.slice(MAX_VERSIONS).map((v) => db.removeVersion(v.id)));
}

export const versionsOf = db.versionsOf;

/** Brings back an older version. The current text is kept as a version first, so a restore can be undone. */
export async function restoreVersion(v: NoteVersion) {
  const n = notes.get(v.noteId);
  if (n) await maybeSnapshot(n, true);
  await saveNote(v.noteId, { title: v.title, doc: v.doc });
}

export const trashNote = (id: string) => {
  const n = notes.get(id);
  return n ? write({ ...n, deletedAt: Date.now(), updatedAt: Date.now(), dirty: true }) : undefined;
};

export const restoreNote = (id: string) => {
  const n = notes.get(id);
  if (!n) return;
  const { deletedAt: _d, ...rest } = n;
  return write({ ...rest, updatedAt: Date.now(), dirty: true });
};

/** Drops a note that was opened and left empty, which never counted as a note. */
export async function discardIfEmpty(id: string) {
  const n = notes.get(id);
  if (!n || !isEmptyDoc(n.doc)) return;
  notes.delete(id);
  publish();
  await db.removeNote(id);
  channel?.postMessage(id);
}

/** Moves every note in a folder (and its sub-folders) when the folder is renamed. */
export async function renameFolder(from: string, to: string) {
  const moved = snapshot.filter((n) => n.folder === from || n.folder.startsWith(from + "/"));
  await Promise.all(moved.map((n) => saveNote(n.id, { folder: to + n.folder.slice(from.length) })));
}

/** Applies a note from another device or a backup. The local copy is kept as a version when it's about to be replaced. */
export async function mergeRemote(remote: Note, dirty = false) {
  const local = notes.get(remote.id);
  if (local && local.updatedAt >= remote.updatedAt) return false;
  if (local && !isEmptyDoc(local.doc)) await maybeSnapshot(local, true);
  await write({ ...remote, dirty });
  return true;
}

export const markSynced = async (n: Note) => {
  const cur = notes.get(n.id);
  if (!cur || cur.updatedAt !== n.updatedAt) return;
  await write({ ...cur, dirty: false });
};

export async function eraseAllNotes() {
  await db.clearAll();
  notes = new Map();
  publish();
  channel?.postMessage("erased");
}

/** Every folder in use, plus empty ones you've made, including the parents of nested folders. */
export function folderList(list: Note[], extra: string[]): string[] {
  const set = new Set<string>();
  const add = (path: string) => {
    const parts = path.split("/").filter(Boolean);
    parts.forEach((_, i) => set.add(parts.slice(0, i + 1).join("/")));
  };
  list.forEach((n) => !n.deletedAt && add(n.folder));
  extra.forEach(add);
  return [...set].sort((a, b) => a.localeCompare(b));
}

export const blankDoc = (text?: string): NoteNode => (text ? { type: "doc", content: text.split(/\n+/).map((t) => ({ type: "paragraph", content: [{ type: "text", text: t }] })) } : EMPTY_DOC);
