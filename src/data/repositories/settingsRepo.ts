import type { SQLiteDatabase } from 'expo-sqlite';

import { RULES, type DurationMethod } from '@/src/domain/seatime/rules.config';

/** Typed settings with defaults. Values are stored as JSON strings. */
export interface AppSettings {
  durationMethod: DurationMethod;
  themePreference: 'system' | 'light' | 'dark';
  /** Days before expiry for reminders (brief §10 defaults). */
  reminderOffsets: number[];
  autoLockSeconds: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  durationMethod: RULES.duration.defaultMethod,
  themePreference: 'system',
  reminderOffsets: [180, 120, 90, 60, 30, 15, 7, 1, 0],
  autoLockSeconds: 60,
};

export async function getSettings(db: SQLiteDatabase): Promise<AppSettings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM application_settings');
  const out: AppSettings = { ...DEFAULT_SETTINGS };
  for (const { key, value } of rows) {
    if (!(key in DEFAULT_SETTINGS)) continue;
    try {
      (out as unknown as Record<string, unknown>)[key] = JSON.parse(value);
    } catch {
      // Ignore a corrupt value and keep the default.
    }
  }
  return out;
}

export async function setSetting<K extends keyof AppSettings>(db: SQLiteDatabase, key: K, value: AppSettings[K]): Promise<void> {
  await db.runAsync(
    'INSERT INTO application_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    JSON.stringify(value),
  );
}
