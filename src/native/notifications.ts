import { isNative } from "../platform";
import { planNotifications } from "../reminders";
import type { ContestSoon } from "../reminders";
import type { State } from "../store/types";

/**
 * In the Android app, reminders are scheduled with the phone itself, so they arrive at the right time even when the
 * app is closed. Every change replaces the whole schedule.
 */
export async function scheduleNative(state: State, contests: ContestSoon[]) {
  if (!isNative()) return;
  const { LocalNotifications } = await import("@capacitor/local-notifications");
  let perm = await LocalNotifications.checkPermissions();
  if (perm.display === "prompt") perm = await LocalNotifications.requestPermissions();
  if (perm.display !== "granted") return;
  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
  const plan = planNotifications(state, contests);
  if (!plan.length) return;
  await LocalNotifications.schedule({
    notifications: plan.map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      schedule: { at: new Date(n.at), allowWhileIdle: true },
      extra: { route: n.route },
    })),
  });
}

/** Tapping a reminder opens the page it's about. */
export async function listenForNotificationTaps(go: (route: string) => void) {
  if (!isNative()) return;
  const { LocalNotifications } = await import("@capacitor/local-notifications");
  await LocalNotifications.addListener("localNotificationActionPerformed", (e) => {
    const route = (e.notification.extra as { route?: string } | undefined)?.route;
    if (route) go(route);
  });
}
