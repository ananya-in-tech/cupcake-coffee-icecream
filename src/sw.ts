import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from "workbox-precaching";
import { NavigationRoute, registerRoute } from "workbox-routing";
import { CacheFirst, StaleWhileRevalidate } from "workbox-strategies";

/* The app's service worker. It's typed loosely on purpose: the rest of the project builds against the DOM library, not the worker one. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sw = self as any;

// Everything the build produced, including the editor, diagrams and math, so the whole app runs offline.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
precacheAndRoute((self as any).__WB_MANIFEST);
cleanupOutdatedCaches();

// Any address inside the app opens the app, even with no connection.
registerRoute(new NavigationRoute(createHandlerBoundToURL(`${import.meta.env.BASE_URL}index.html`)));

registerRoute(({ url }) => url.origin === "https://fonts.googleapis.com", new StaleWhileRevalidate({ cacheName: "font-css" }));
registerRoute(({ url }) => url.origin === "https://fonts.gstatic.com", new CacheFirst({ cacheName: "font-files" }));

sw.addEventListener("message", (e: { data?: { type?: string } }) => {
  if (e.data?.type === "SKIP_WAITING") sw.skipWaiting();
});

/** The reminders the app last saved, read straight from its IndexedDB. */
function savedReminders(): Promise<{ id: string; title: string; body: string; route: string }[]> {
  return new Promise((resolve) => {
    const open = indexedDB.open("cci-notes");
    open.onerror = () => resolve([]);
    open.onsuccess = () => {
      try {
        const get = open.result.transaction("kv").objectStore("kv").get("reminders");
        get.onsuccess = () => resolve(get.result ?? []);
        get.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    };
  });
}

// Chrome and Edge wake an installed app about once a day. An open window does a full sync; otherwise the sync runs when you next open it.
sw.addEventListener("periodicsync", (e: { tag: string; waitUntil: (p: Promise<unknown>) => void }) => {
  if (e.tag !== "cci-daily") return;
  e.waitUntil(
    (async () => {
      const windows = await sw.clients.matchAll({ type: "window" });
      if (windows.length) {
        windows.forEach((w: { postMessage: (m: unknown) => void }) => w.postMessage({ type: "cci-sync" }));
        return;
      }
      for (const r of await savedReminders()) {
        await sw.registration.showNotification(r.title, { body: r.body, tag: r.id, icon: `${import.meta.env.BASE_URL}icon-192.png`, data: { route: r.route } });
      }
    })()
  );
});

sw.addEventListener("notificationclick", (e: { notification: { close: () => void; data?: { route?: string } }; waitUntil: (p: Promise<unknown>) => void }) => {
  e.notification.close();
  e.waitUntil(sw.clients.openWindow(`${import.meta.env.BASE_URL}${e.notification.data?.route ?? ""}`));
});
