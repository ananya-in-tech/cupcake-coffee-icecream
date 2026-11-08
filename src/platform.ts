import { Capacitor } from "@capacitor/core";

/** True inside the Android app, false on the website and the installed Windows app. */
export const isNative = () => Capacitor.isNativePlatform();

const toBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

/**
 * Saves a file the person asked for. The website downloads it; the Android app can't download from its web view,
 * so it writes the file and opens the share sheet, where you pick Files, Drive or another app.
 */
export async function saveFile(name: string, blob: Blob) {
  if (isNative()) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([import("@capacitor/filesystem"), import("@capacitor/share")]);
    const written = await Filesystem.writeFile({ path: name, data: await toBase64(blob), directory: Directory.Cache });
    await Share.share({ title: name, files: [written.uri] });
    return;
  }
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  a.click();
  URL.revokeObjectURL(href);
}

/** Opens a web page outside the app: a browser tab in the Android app, a new tab on the website. */
export async function openExternal(url: string) {
  if (isNative()) {
    const { Browser } = await import("@capacitor/browser");
    await Browser.open({ url });
  } else window.open(url, "_blank", "noopener,noreferrer");
}

/**
 * Fetches a page from a site that doesn't allow calls from browsers. The Android app makes the request natively,
 * so it needs no proxy; the website returns null and uses the proxy instead.
 */
export async function nativeGet(url: string): Promise<string | null> {
  if (!isNative()) return null;
  const { CapacitorHttp } = await import("@capacitor/core");
  const res = await CapacitorHttp.get({ url, responseType: "text" });
  if (res.status < 200 || res.status >= 300) throw new Error(`The site answered ${res.status}`);
  return typeof res.data === "string" ? res.data : JSON.stringify(res.data);
}

/** In the Android app, links to other sites open in a browser tab instead of replacing the app. */
export function installExternalLinks() {
  if (!isNative()) return;
  document.addEventListener("click", (e) => {
    const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!a || e.defaultPrevented) return;
    const u = new URL(a.href, window.location.href);
    if (u.origin === window.location.origin || !/^https?:$/.test(u.protocol)) return;
    e.preventDefault();
    void openExternal(u.href);
  });
}
