/**
 * Local expiry reminders through expo-notifications. Local only: no push
 * token is requested and nothing is sent to a server. Delivery is best effort;
 * the OS may delay or drop scheduled notifications.
 */
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { REMINDER_HOUR, type Reminder } from '@/src/domain/planning/reminders';

const CHANNEL = 'expiry-reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Expiry reminders', importance: AndroidImportance.DEFAULT });
  }
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  if (!cur.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** Replaces every scheduled reminder with this list. Returns how many were scheduled. */
export async function replaceReminders(list: Reminder[]): Promise<number> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const now = Date.now();
  let n = 0;
  for (const r of list) {
    const [y, m, d] = r.date.split('-').map(Number);
    const when = new Date(y, m - 1, d, REMINDER_HOUR, 0, 0); // local time
    if (when.getTime() <= now) continue;
    await Notifications.scheduleNotificationAsync({
      content: { title: r.title, body: r.body, data: { documentId: r.documentId } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: CHANNEL },
    });
    n++;
  }
  return n;
}

export async function clearReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
