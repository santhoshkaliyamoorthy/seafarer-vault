/**
 * SQLite schema and migrations.
 * Migrations run in order; PRAGMA user_version records the last one applied.
 * Never edit a shipped migration. Add a new entry to MIGRATIONS instead.
 * Dates are stored as ISO 'YYYY-MM-DD' TEXT, booleans as INTEGER 0/1.
 */

import { V1 } from './migrations/v1';
import { V2 } from './migrations/v2';

export const DATABASE_NAME = 'seafarer-vault.db';

/** Minimal surface of expo-sqlite's SQLiteDatabase, so this file has no native import. */
export interface Db {
  execAsync(sql: string): Promise<void>;
  getFirstAsync<T>(sql: string, ...params: unknown[]): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

/** Index i holds the SQL that takes the database from version i to i + 1. */
export const MIGRATIONS: string[] = [V1, V2];

export const DATABASE_VERSION = MIGRATIONS.length;

/** Pass to <SQLiteProvider onInit>. Runs every pending migration, each in its own transaction. */
export async function migrateDbIfNeeded(db: Db): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let current = row?.user_version ?? 0;
  if (current >= DATABASE_VERSION) return;

  while (current < DATABASE_VERSION) {
    const sql = MIGRATIONS[current];
    const next = current + 1;
    await db.withTransactionAsync(async () => {
      await db.execAsync(sql);
      await db.execAsync(`PRAGMA user_version = ${next}`);
    });
    current = next;
  }
}
