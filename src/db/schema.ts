/**
 * SQLite schema and migrations.
 * Migrations run in order; PRAGMA user_version records the last one applied.
 * Never edit a shipped migration. Add a new entry to MIGRATIONS instead.
 * Dates are stored as ISO 'YYYY-MM-DD' TEXT, booleans as INTEGER 0/1.
 */

export const DATABASE_NAME = 'seafarer-vault.db';

/** Minimal surface of expo-sqlite's SQLiteDatabase, so this file has no native import. */
export interface Db {
  execAsync(sql: string): Promise<void>;
  getFirstAsync<T>(sql: string, ...params: unknown[]): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

const V1 = `
CREATE TABLE IF NOT EXISTS seafarer_profile (
  id               INTEGER PRIMARY KEY CHECK (id = 1),
  full_name        TEXT NOT NULL,
  indos_no         TEXT,
  cdc_no           TEXT,
  nationality      TEXT NOT NULL DEFAULT 'IN',
  date_of_birth    TEXT,
  current_rank     TEXT NOT NULL,
  duration_method  TEXT NOT NULL DEFAULT 'CALENDAR' CHECK (duration_method IN ('CALENDAR','FLAT_30')),
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS documents (
  id                 TEXT PRIMARY KEY,
  category           TEXT NOT NULL CHECK (category IN ('COC','CDC','PASSPORT','DCE','STCW_COURSE','MEDICAL','VISA','OTHER')),
  -- Engine code for CoCs, DCEs and courses: SECOND_MATE_FG, BASIC_OIL_CHEM, ADV_OIL_TANKER, ...
  doc_type           TEXT,
  title              TEXT NOT NULL,
  number             TEXT,
  issuing_authority  TEXT,
  issue_date         TEXT,
  expiry_date        TEXT,
  file_uri           TEXT,
  notes              TEXT,
  created_at         TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at         TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_documents_expiry ON documents(expiry_date);

CREATE TABLE IF NOT EXISTS sea_service_logs (
  id                        TEXT PRIMARY KEY,
  vessel_name               TEXT NOT NULL,
  imo_number                TEXT,
  vessel_type               TEXT NOT NULL,
  gross_tonnage             INTEGER NOT NULL CHECK (gross_tonnage > 0),
  rank                      TEXT NOT NULL,
  company                   TEXT,
  sign_on                   TEXT NOT NULL,
  sign_off                  TEXT NOT NULL,
  is_dgs_verified           INTEGER NOT NULL DEFAULT 0 CHECK (is_dgs_verified IN (0,1)),
  -- JSON array of 'OIL' | 'CHEMICAL' | 'GAS', from the company cargo certificate.
  cargo_families_certified  TEXT,
  loading_ops               INTEGER,
  discharge_ops             INTEGER,
  notes                     TEXT,
  created_at                TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at                TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (sign_off >= sign_on)
);
CREATE INDEX IF NOT EXISTS idx_sea_service_sign_on ON sea_service_logs(sign_on);

CREATE TABLE IF NOT EXISTS joining_packs (
  id               TEXT PRIMARY KEY,
  title            TEXT NOT NULL,
  vessel_name      TEXT,
  joining_date     TEXT,
  -- JSON array of documents.id, in the order they go into the merged PDF.
  document_ids     TEXT NOT NULL DEFAULT '[]',
  output_file_uri  TEXT,
  status           TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','READY','SENT')),
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

/** Index i holds the SQL that takes the database from version i to i + 1. */
export const MIGRATIONS: string[] = [V1];

export const DATABASE_VERSION = MIGRATIONS.length;

/** Pass to <SQLiteProvider onInit>. Seeding is separate, see seed.ts. */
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
