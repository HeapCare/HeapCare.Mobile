export interface PushNotificationPreferences {
  queueCalls: boolean;
  appointmentReminders: boolean;
  labCriticalAlerts: boolean;
  billingReceipts: boolean;
}

export const defaultPushPreferences: PushNotificationPreferences = {
  queueCalls: true,
  appointmentReminders: true,
  labCriticalAlerts: true,
  billingReceipts: false,
};

export type PushCategory = keyof PushNotificationPreferences;

export function shouldDeliverLocalPush(
  prefs: PushNotificationPreferences,
  category: PushCategory,
  isAppForegrounded: boolean
): boolean {
  if (!prefs[category]) return false;
  if (category === "labCriticalAlerts") return true;
  return !isAppForegrounded;
}
