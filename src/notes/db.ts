import type { Note, NoteVersion, StoredImage } from "./types";

/**
 * Notes live in IndexedDB rather than with the rest of your progress: localStorage holds only a few megabytes,
 * and images and version history would soon fill it.
 */
const NAME = "cci-notes";
const VERSION = 1;

let opening: Promise<IDBDatabase> | null = null;

function open() {
  return (opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore("notes", { keyPath: "id" });
      db.createObjectStore("versions", { keyPath: "id" }).createIndex("noteId", "noteId");
      db.createObjectStore("images", { keyPath: "id" });
      db.createObjectStore("kv");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      opening = null;
      reject(req.error);
    };
  }));
}

type StoreName = "notes" | "versions" | "images" | "kv";

const result = <T>(req: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

const store = async (name: StoreName, mode: IDBTransactionMode) => (await open()).transaction(name, mode).objectStore(name);

export const getAll = async <T>(name: StoreName) => result<T[]>((await store(name, "readonly")).getAll());
export const getOne = async <T>(name: StoreName, key: string) => result<T | undefined>((await store(name, "readonly")).get(key));
export const putOne = async (name: StoreName, value: unknown, key?: string) => {
  await result((await store(name, "readwrite")).put(value, key));
};
export const removeOne = async (name: StoreName, key: string) => {
  await result((await store(name, "readwrite")).delete(key));
};

export const allNotes = () => getAll<Note>("notes");
export const putNote = (n: Note) => putOne("notes", n);
export const removeNote = (id: string) => removeOne("notes", id);

export async function versionsOf(noteId: string): Promise<NoteVersion[]> {
  const list = await result<NoteVersion[]>((await store("versions", "readonly")).index("noteId").getAll(noteId));
  return list.sort((a, b) => b.at - a.at);
}
export const putVersion = (v: NoteVersion) => putOne("versions", v);
export const removeVersion = (id: string) => removeOne("versions", id);

export const getImage = (id: string) => getOne<StoredImage>("images", id);
export const putImage = (i: StoredImage) => putOne("images", i);
export const allImages = () => getAll<StoredImage>("images");

export const kvGet = <T>(key: string) => getOne<T>("kv", key);
export const kvSet = (key: string, value: unknown) => putOne("kv", value, key);

export async function clearAll() {
  for (const name of ["notes", "versions", "images", "kv"] as StoreName[]) await result((await store(name, "readwrite")).clear());
}
