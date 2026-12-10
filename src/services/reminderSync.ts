import type { SQLiteDatabase } from 'expo-sqlite';

import { listDocuments } from '@/src/data/repositories/documentsRepo';
import { getSettings } from '@/src/data/repositories/settingsRepo';
import { todayIso } from '@/src/domain/expiry';
import { reminderSchedule } from '@/src/domain/planning/reminders';

import { clearReminders, replaceReminders } from './notifications';

/** Re-schedules local reminders from the current vault. Safe to call often. */
export async function syncReminders(db: SQLiteDatabase): Promise<number> {
  const settings = await getSettings(db);
  if (!settings.remindersEnabled) {
    await clearReminders();
    return 0;
  }
  const docs = await listDocuments(db);
  return replaceReminders(reminderSchedule(docs, settings.reminderOffsets, todayIso()));
}
