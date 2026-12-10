/**
 * Create and restore encrypted backups of the whole vault: profile, settings,
 * documents, attachments (re-encrypted under the backup key), renewal history,
 * vessels and sea service.
 *
 * Restoring treats the file as untrusted: only known tables and the columns
 * that exist in this app's schema are written, with bound parameters.
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import { DATABASE_VERSION } from '@/src/data/schema';
import { newId } from '@/src/data/ids';
import type { BlobStore, Cipher } from '@/src/security/ports';

import { BackupError, FORMAT, FORMAT_VERSION, MIN_PASSPHRASE, readContainer, SCRYPT, writeContainer, type BackupHeader } from './format';

/** Parent tables first. */
export const BACKUP_TABLES = [
  'user_profiles',
  'application_settings',
  'document_categories',
  'seafarer_documents',
  'document_attachments',
  'certificate_renewals',
  'vessels',
  'sea_service_records',
  'sea_service_evidence',
  'career_targets',
  'training_courses',
] as const;
type Table = (typeof BACKUP_TABLES)[number];

export interface BackupDeps {
  db: SQLiteDatabase;
  /** The device's file cipher (attachments at rest). */
  fileCipher: Cipher;
  store: BlobStore;
  kdf: (passphrase: string, salt: Uint8Array, p: { N: number; r: number; p: number; dkLen: number }) => Promise<Uint8Array>;
  cipherFor: (key: Uint8Array) => Cipher;
  randomBytes: (n: number) => Uint8Array;
  now: () => Date;
}

interface Manifest {
  tables: Partial<Record<Table, Record<string, unknown>[]>>;
  /** file_path of each attachment, in section order (section i + 1). */
  files: string[];
}

const b64 = {
  enc: (u: Uint8Array) => {
    let s = '';
    for (const x of u) s += String.fromCharCode(x);
    return btoa(s);
  },
  dec: (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
};

export function checkPassphrase(p: string): string | null {
  if (p.length < MIN_PASSPHRASE) return `Use at least ${MIN_PASSPHRASE} characters.`;
  if (/^(.)\1+$/.test(p)) return 'Use a passphrase that is not one repeated character.';
  return null;
}

export async function createBackup(d: BackupDeps, passphrase: string): Promise<{ bytes: Uint8Array; documents: number; files: number }> {
  const problem = checkPassphrase(passphrase);
  if (problem) throw new BackupError(problem);
  const tables: Manifest['tables'] = {};
  for (const t of BACKUP_TABLES) {
    const where = t === 'document_categories' ? ' WHERE is_system = 0' : '';
    tables[t] = await d.db.getAllAsync<Record<string, unknown>>(`SELECT * FROM ${t}${where}`);
  }
  const attachments = (tables.document_attachments ?? []) as { file_path: string; encrypted: number }[];
  const salt = d.randomBytes(16);
  const key = await d.kdf(passphrase, salt, SCRYPT);
  const c = d.cipherFor(key);
  const manifest: Manifest = { tables, files: attachments.map((a) => a.file_path) };
  const sections = [await c.encrypt(new TextEncoder().encode(JSON.stringify(manifest)))];
  for (const a of attachments) {
    const raw = await d.store.read(a.file_path);
    const plain = a.encrypted ? await d.fileCipher.decrypt(raw) : raw;
    sections.push(await c.encrypt(plain));
  }
  const header: BackupHeader = {
    format: FORMAT, version: FORMAT_VERSION, kdf: { name: 'scrypt', N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, salt: b64.enc(salt) },
    createdAt: d.now().toISOString(), schemaVersion: DATABASE_VERSION, sections: sections.length,
  };
  const bytes = writeContainer(header, sections);
  await d.db.runAsync(
    `INSERT INTO backup_metadata (id, kind, byte_size, schema_version, created_at) VALUES (?, 'BACKUP', ?, ?, ?)`,
    newId(), bytes.length, DATABASE_VERSION, header.createdAt,
  );
  return { bytes, documents: (tables.seafarer_documents ?? []).length, files: attachments.length };
}

/** Reads the header without the passphrase, for a confirmation screen. */
export function inspectBackup(bytes: Uint8Array): { createdAt: string; schemaVersion: number; files: number } {
  const { header } = readContainer(bytes);
  return { createdAt: header.createdAt, schemaVersion: header.schemaVersion, files: header.sections - 1 };
}

/**
 * Replaces everything in the vault with the backup. Decrypts and validates the
 * whole file before deleting anything, so a wrong passphrase or damaged file
 * leaves the current data untouched.
 */
export async function restoreBackup(d: BackupDeps, bytes: Uint8Array, passphrase: string): Promise<{ documents: number; files: number }> {
  const { header, sections } = readContainer(bytes);
  if (header.schemaVersion > DATABASE_VERSION) throw new BackupError('This backup was made by a newer version of SeafarerVault. Update the app first.');
  const key = await d.kdf(passphrase, b64.dec(header.kdf.salt), { N: header.kdf.N, r: header.kdf.r, p: header.kdf.p, dkLen: 32 });
  const c = d.cipherFor(key);
  let manifest: Manifest;
  try {
    manifest = JSON.parse(new TextDecoder().decode(await c.decrypt(sections[0])));
  } catch {
    throw new BackupError('Wrong passphrase, or the backup file is damaged.');
  }
  if (!manifest || typeof manifest !== 'object' || !Array.isArray(manifest.files) || typeof manifest.tables !== 'object') {
    throw new BackupError('The backup file is damaged.');
  }
  if (manifest.files.length !== sections.length - 1) throw new BackupError('The backup file is incomplete.');

  // Decrypt every file and re-encrypt it under this device's key, before touching the database.
  const newNames = new Map<string, string>();
  const written: string[] = [];
  try {
    for (let i = 0; i < manifest.files.length; i++) {
      let plain: Uint8Array;
      try {
        plain = await c.decrypt(sections[i + 1]);
      } catch {
        throw new BackupError('The backup file is damaged.');
      }
      const name = `${newId()}.bin`;
      await d.store.write(name, await d.fileCipher.encrypt(plain));
      written.push(name);
      newNames.set(String(manifest.files[i]), name);
    }

    const columns = new Map<string, Set<string>>();
    for (const t of BACKUP_TABLES) {
      const info = await d.db.getAllAsync<{ name: string }>(`PRAGMA table_info(${t})`);
      columns.set(t, new Set(info.map((x) => x.name)));
    }
    const oldFiles = await d.db.getAllAsync<{ file_path: string }>('SELECT file_path FROM document_attachments');

    await d.db.withTransactionAsync(async () => {
      await d.db.execAsync('PRAGMA defer_foreign_keys = ON;');
      for (const t of [...BACKUP_TABLES].reverse()) {
        await d.db.runAsync(t === 'document_categories' ? 'DELETE FROM document_categories WHERE is_system = 0' : `DELETE FROM ${t}`);
      }
      for (const t of BACKUP_TABLES) {
        const rows = manifest.tables[t];
        if (!Array.isArray(rows)) continue;
        const allowed = columns.get(t)!;
        for (const row of rows) {
          if (!row || typeof row !== 'object') throw new BackupError('The backup file is damaged.');
          const r = { ...row } as Record<string, unknown>;
          if (t === 'document_attachments') {
            const mapped = newNames.get(String(r.file_path));
            if (!mapped) throw new BackupError('The backup file is damaged.');
            r.file_path = mapped;
            r.encrypted = 1;
          }
          const cols = Object.keys(r).filter((k) => allowed.has(k));
          const vals = cols.map((k) => {
            const v = r[k];
            if (v === null || typeof v === 'number' || typeof v === 'string') return v;
            throw new BackupError('The backup file is damaged.');
          });
          if (!cols.length) continue;
          const sql = t === 'document_categories'
            ? `INSERT OR IGNORE INTO ${t} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`
            : `INSERT INTO ${t} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`;
          await d.db.runAsync(sql, ...(vals as (string | number | null)[]));
        }
      }
    });
    await d.db.runAsync(
      `INSERT INTO backup_metadata (id, kind, byte_size, schema_version, created_at) VALUES (?, 'RESTORE', ?, ?, ?)`,
      newId(), bytes.length, header.schemaVersion, d.now().toISOString(),
    );
    // Only now remove the old files.
    for (const f of oldFiles) await d.store.delete(f.file_path);
  } catch (e) {
    for (const n of written) await d.store.delete(n);
    throw e;
  }
  return { documents: (manifest.tables.seafarer_documents ?? []).length, files: manifest.files.length };
}
