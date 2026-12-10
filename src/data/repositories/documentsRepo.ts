import type { SQLiteDatabase } from 'expo-sqlite';

import { newId } from '../ids';
import type { SeafarerDocumentRow } from '../types';

export type DocumentInput = Pick<SeafarerDocumentRow, 'category_code' | 'name' | 'validity_kind'> &
  Partial<
    Pick<
      SeafarerDocumentRow,
      'doc_type_code' | 'number' | 'issuing_authority' | 'issue_date' | 'expiry_date' | 'revalidation_due' | 'refresher_due' | 'notes'
    >
  >;

export async function listDocuments(db: SQLiteDatabase, opts: { includeArchived?: boolean } = {}): Promise<SeafarerDocumentRow[]> {
  return db.getAllAsync<SeafarerDocumentRow>(
    `SELECT * FROM seafarer_documents ${opts.includeArchived ? '' : "WHERE status = 'ACTIVE'"} ORDER BY category_code, name`,
  );
}

export async function addDocument(db: SQLiteDatabase, d: DocumentInput): Promise<string> {
  const id = newId();
  await db.runAsync(
    `INSERT INTO seafarer_documents (id, category_code, doc_type_code, name, number, issuing_authority, issue_date, expiry_date,
       validity_kind, revalidation_due, refresher_due, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id, d.category_code, d.doc_type_code ?? null, d.name.trim(), d.number ?? null, d.issuing_authority ?? null, d.issue_date ?? null,
    d.validity_kind === 'EXPIRES' ? d.expiry_date ?? null : null, d.validity_kind, d.revalidation_due ?? null, d.refresher_due ?? null,
    d.notes ?? null,
  );
  return id;
}

export async function archiveDocument(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync(
    `UPDATE seafarer_documents SET status = 'ARCHIVED', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`,
    id,
  );
}
