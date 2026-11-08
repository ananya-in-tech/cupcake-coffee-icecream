import { getImage, putImage } from "./db";
import { IMAGE_SCHEME } from "./types";

const MAX_SIDE = 1400;

const blobFromCanvas = (c: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => c.toBlob(resolve, type, quality));

/**
 * Shrinks an image and stores it on this device, returning the address to put in the note.
 * Keeping images small lets each one fit in a single cloud document when you sync.
 */
export async function storeImage(file: Blob): Promise<{ src: string; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = (await blobFromCanvas(canvas, "image/webp", 0.82)) ?? file;
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  await putImage({ id, blob, width, height, dirty: true });
  return { src: IMAGE_SCHEME + id, width, height };
}

const urls = new Map<string, string>();

/** An address the browser can display for a stored image. */
export async function imageUrl(src: string): Promise<string | null> {
  if (!src.startsWith(IMAGE_SCHEME)) return src;
  const id = src.slice(IMAGE_SCHEME.length);
  const known = urls.get(id);
  if (known) return known;
  const rec = await getImage(id);
  if (!rec) return null;
  const made = URL.createObjectURL(rec.blob);
  urls.set(id, made);
  return made;
}

export const blobToDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

export const dataUrlToBlob = (data: string) => fetch(data).then((r) => r.blob());
