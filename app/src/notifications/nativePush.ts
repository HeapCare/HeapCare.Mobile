import {
  shouldDeliverLocalPush,
  type PushCategory,
  type PushNotificationPreferences,
} from "./pushPreferences";

export interface PushDispatchOutcome {
  delivered: boolean;
  reason?: string;
}

/**
 * Dispatches a local notification via `expo-notifications` when available in a
 * native device build, respecting per-category user preferences.
 */
export async function dispatchLocalNotificationIfAllowed(opts: {
  prefs: PushNotificationPreferences;
  category: PushCategory;
  isAppForegrounded: boolean;
  title: string;
  body: string;
}): Promise<PushDispatchOutcome> {
  if (!shouldDeliverLocalPush(opts.prefs, opts.category, opts.isAppForegrounded)) {
    return { delivered: false, reason: "Filtered by preferences or foreground state" };
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    const dynamicRequire = new Function("m", "return require(m)") as (m: string) => {
      scheduleNotificationAsync: (arg: {
        content: { title: string; body: string };
        trigger: null;
      }) => Promise<string>;
    };
    const notifications = dynamicRequire("expo-notifications");
    await notifications.scheduleNotificationAsync({
      content: { title: opts.title, body: opts.body },
      trigger: null,
    });
    return { delivered: true };
  } catch {
    return { delivered: false, reason: "Native notifications module unavailable" };
  }
}
