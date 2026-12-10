import type { SQLiteDatabase } from 'expo-sqlite';

import type { UserProfileRow } from '../types';

export type ProfileInput = Partial<Omit<UserProfileRow, 'id' | 'onboarding_completed_at'>>;

const FIELDS: (keyof ProfileInput)[] = [
  'full_name',
  'nationality',
  'department',
  'current_rank',
  'target_rank',
  'administration',
  'coc_grade',
  'coc_number',
  'indos_number',
  'preferred_currency',
  'preferred_language',
];

export async function getProfile(db: SQLiteDatabase): Promise<UserProfileRow | null> {
  return db.getFirstAsync<UserProfileRow>('SELECT * FROM user_profiles WHERE id = 1');
}

/** Creates the profile row if needed, then updates only the fields given. Empty strings are stored as NULL. */
export async function saveProfile(db: SQLiteDatabase, input: ProfileInput): Promise<void> {
  const entries = FIELDS.filter((f) => f in input).map((f) => {
    const v = input[f];
    return [f, typeof v === 'string' && v.trim() === '' ? null : typeof v === 'string' ? v.trim() : v ?? null] as const;
  });
  await db.withTransactionAsync(async () => {
    await db.runAsync('INSERT OR IGNORE INTO user_profiles (id) VALUES (1)');
    if (entries.length === 0) return;
    const sets = entries.map(([f]) => `${f} = ?`).join(', ');
    await db.runAsync(
      `UPDATE user_profiles SET ${sets}, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = 1`,
      ...entries.map(([, v]) => v),
    );
  });
}

export async function completeOnboarding(db: SQLiteDatabase): Promise<void> {
  await db.runAsync('INSERT OR IGNORE INTO user_profiles (id) VALUES (1)');
  await db.runAsync(
    `UPDATE user_profiles SET onboarding_completed_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = 1 AND onboarding_completed_at IS NULL`,
  );
}
