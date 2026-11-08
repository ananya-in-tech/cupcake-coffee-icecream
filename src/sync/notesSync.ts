import { allImages, getImage, kvGet, kvSet, putImage } from "../notes/db";
import { blobToDataUrl, dataUrlToBlob } from "../notes/images";
import { allNotesNow, markSynced, mergeRemote, startNotes } from "../notes/store";
import { imageIds } from "../notes/text";
import type { Note } from "../notes/types";
import { services } from "./firebase";

/** A Firestore document holds at most 1 MiB, which is why each note and image gets its own. */
const MAX_DOC = 1_000_000;
const LAST_PULL = "sync:lastPull";

/**
 * Sends notes changed here to users/{uid}/notes and brings down anything newer. The newest edit of a note wins,
 * and the copy it replaces is kept in version history on this device.
 */
export async function syncNotes(uid: string) {
  await startNotes();
  const { fsMod, db } = await services();
  const { collection, doc, getDoc, getDocs, query, setDoc, where } = fsMod;
  const notesCol = collection(db, "users", uid, "notes");

  const since = (await kvGet<number>(LAST_PULL)) ?? 0;
  const snap = await getDocs(query(notesCol, where("updatedAt", ">", since)));
  let newest = since;
  let pulled = 0;
  for (const d of snap.docs) {
    const data = d.data();
    newest = Math.max(newest, Number(data.updatedAt) || 0);
    if (await mergeRemote(JSON.parse(String(data.json)) as Note)) pulled++;
  }

  let pushed = 0;
  let skipped = 0;
  for (const n of allNotesNow().filter((x) => x.dirty)) {
    const { dirty: _dirty, ...clean } = n;
    const json = JSON.stringify(clean);
    if (json.length > MAX_DOC) {
      skipped++;
      continue;
    }
    await setDoc(doc(notesCol, n.id), { json, updatedAt: n.updatedAt });
    await markSynced(n);
    pushed++;
  }

  for (const img of (await allImages()).filter((i) => i.dirty)) {
    const data = await blobToDataUrl(img.blob);
    if (data.length > MAX_DOC) continue;
    await setDoc(doc(db, "users", uid, "images", img.id), { data, width: img.width, height: img.height });
    await putImage({ ...img, dirty: false });
  }

  for (const id of new Set(allNotesNow().flatMap((n) => imageIds(n.doc)))) {
    if (await getImage(id)) continue;
    const d = await getDoc(doc(db, "users", uid, "images", id));
    if (d.exists()) await putImage({ id, blob: await dataUrlToBlob(String(d.data().data)), width: Number(d.data().width), height: Number(d.data().height) });
  }

  await kvSet(LAST_PULL, newest);
  return { pushed, pulled, skipped };
}

/** Removes the cloud copies of notes and images when you erase everything. */
export async function eraseCloudNotes(uid: string) {
  const { fsMod, db } = await services();
  for (const name of ["notes", "images"]) {
    const snap = await fsMod.getDocs(fsMod.collection(db, "users", uid, name));
    await Promise.all(snap.docs.map((d) => fsMod.deleteDoc(d.ref)));
  }
}
