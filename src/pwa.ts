import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { url } from "./paths";

const DAY = 24 * 3_600_000;

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}

let installEvent: InstallEvent | null = null;
/** A new version that has finished downloading, waiting for you to switch to it. */
let waiting: ServiceWorker | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

/** New versions wait instead of taking over at once, because an open page may still need files from the version it started with. */
function watchForUpdates(reg: ServiceWorkerRegistration) {
  const offer = (w: ServiceWorker | null) => {
    if (w && navigator.serviceWorker.controller) {
      waiting = w;
      changed();
    }
  };
  offer(reg.waiting);
  reg.addEventListener("updatefound", () => {
    const w = reg.installing;
    w?.addEventListener("statechange", () => w.state === "installed" && offer(w));
  });
}

/** Registers the service worker and, where the browser allows it, the daily background wake-up. */
export function startPwa() {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installEvent = e as InstallEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener("appinstalled", () => {
    installEvent = null;
    listeners.forEach((l) => l());
  });
  // The Android app ships its files inside the app, so it needs no service worker.
  if (!import.meta.env.PROD || !("serviceWorker" in navigator) || Capacitor.isNativePlatform()) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register(url("sw.js"))
      .then((reg) => {
        watchForUpdates(reg);
        return navigator.serviceWorker.ready;
      })
      .then(registerDailySync)
      .catch(() => {
        /* the app still works online without it */
      });
  });
}

/** Works in Chrome and Edge once the app is installed. Everywhere else, sync runs when the app opens. */
async function registerDailySync(reg: ServiceWorkerRegistration) {
  const periodic = (reg as unknown as { periodicSync?: { register: (tag: string, o: { minInterval: number }) => Promise<void> } }).periodicSync;
  if (!periodic) return;
  const status = await navigator.permissions.query({ name: "periodic-background-sync" as PermissionName }).catch(() => null);
  if (status?.state === "granted") await periodic.register("cci-daily", { minInterval: DAY });
}

export const backgroundSyncSupported = () => "serviceWorker" in navigator && "periodicSync" in ServiceWorkerRegistration.prototype;

export const isInstalled = () => window.matchMedia("(display-mode: standalone)").matches;

/** Offers to install the app, when the browser says it can. */
export function useInstall() {
  const [, bump] = useState(0);
  useEffect(() => {
    const l = () => bump((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  return {
    canInstall: !!installEvent,
    install: async () => {
      await installEvent?.prompt();
      installEvent = null;
      listeners.forEach((l) => l());
    },
  };
}

/** Whether a new version is ready, and how to switch to it. */
export function useUpdate() {
  const [, bump] = useState(0);
  useEffect(() => {
    const l = () => bump((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  return {
    ready: !!waiting,
    apply: () => {
      navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload());
      waiting?.postMessage({ type: "SKIP_WAITING" });
    },
  };
}

/** Tracks whether you're online. */
export function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
    };
  }, []);
  return online;
}
