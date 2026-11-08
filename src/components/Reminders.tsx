import { useEffect, useState } from "react";
import { cachedUpcoming } from "../contests/api";
import { kvSet } from "../notes/db";
import { pendingReminders, type Reminder } from "../reminders";
import { useUpdate } from "../pwa";
import { isNative } from "../platform";
import { listenForNotificationTaps, scheduleNative } from "../native/notifications";
import { navigate } from "../router";
import { useStore } from "../store/store";
import { url } from "../paths";

const SEEN_KEY = "cci:reminders-seen";
const CHECK_EVERY = 15 * 60_000;

const readSeen = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
  } catch {
    return [];
  }
};

/** Android only allows notifications through the service worker, so that's tried first. */
async function notify(r: Reminder) {
  const options = { body: r.body, tag: r.id, icon: url("icon-192.png"), data: { route: r.route } };
  const reg = await navigator.serviceWorker?.getRegistration();
  if (reg) await reg.showNotification(r.title, options);
  else new Notification(r.title, options);
}

/**
 * Shows reminders when the app is open. Without a push server nothing can fire at an exact time while it's closed,
 * so anything that came due in the meantime appears the next time you open it.
 */
export default function Reminders() {
  const { state } = useStore();
  const [shown, setShown] = useState<Reminder[]>([]);
  const update = useUpdate();

  useEffect(() => void listenForNotificationTaps(navigate), []);
  // In the Android app the phone delivers reminders on time, so the schedule follows every change.
  useEffect(() => {
    if (!isNative()) return;
    const t = window.setTimeout(() => void scheduleNative(state, cachedUpcoming()).catch(() => {}), 3000);
    return () => window.clearTimeout(t);
  }, [state]);

  useEffect(() => {
    const check = () => {
      const seen = readSeen();
      const fresh = pendingReminders(state, cachedUpcoming()).filter((r) => !seen.includes(r.id));
      if (!fresh.length) return;
      if (!isNative() && "Notification" in window && Notification.permission === "granted") fresh.forEach((r) => void notify(r));
      setShown((old) => [...old.filter((o) => !fresh.some((f) => f.id === o.id)), ...fresh]);
      localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, ...fresh.map((r) => r.id)].slice(-60)));
    };
    const first = window.setTimeout(check, 1500);
    const t = window.setInterval(check, CHECK_EVERY);
    // The service worker reads this copy when it wakes up with the app closed.
    void kvSet("reminders", pendingReminders(state, cachedUpcoming())).catch(() => {});
    return () => {
      window.clearTimeout(first);
      window.clearInterval(t);
    };
  }, [state]);

  if (!shown.length && !update.ready) return null;
  return (
    <div className="reminder-bar banner" role="status">
      {update.ready && <button type="button" className="btn sm" onClick={update.apply}>New version ready: reload</button>}
      {shown.slice(0, 3).map((r) => <a key={r.id} href={url(r.route)} onClick={() => setShown((s) => s.filter((x) => x.id !== r.id))}>{r.title}</a>)}
      <span className="spacer" />
      <button type="button" className="icon-btn" aria-label="Dismiss reminders" onClick={() => setShown([])}>×</button>
    </div>
  );
}
