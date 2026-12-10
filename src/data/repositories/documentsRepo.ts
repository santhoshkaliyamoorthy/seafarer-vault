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

export type DocumentFilter = 'ALL' | 'EXPIRING' | 'EXPIRED' | 'NO_EXPIRY' | 'ARCHIVED';

export interface DocumentQuery {
  text?: string;
  category?: string;
  filter?: DocumentFilter;
  /** Needed for EXPIRING/EXPIRED. */
  asOf?: string;
  /** Days ahead that count as "expiring". */
  withinDays?: number;
}

const iso = () => "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
const blank = (v: string | null | undefined) => (v === undefined || v === null || v.trim() === '' ? null : v.trim());

export function isRealDate(v: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return false;
  const dt = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return dt.getUTCFullYear() === +m[1] && dt.getUTCMonth() === +m[2] - 1 && dt.getUTCDate() === +m[3];
}

export class ValidationError extends Error {}

/** Checks the rules the UI must explain before the database CHECKs reject a write. */
export function validateDocument(d: DocumentInput): string[] {
  const errors: string[] = [];
  if (!d.name || d.name.trim() === '') errors.push('Enter a document name.');
  for (const [label, v] of [
    ['Issue date', d.issue_date],
    ['Expiry date', d.expiry_date],
    ['Revalidation date', d.revalidation_due],
    ['Refresher date', d.refresher_due],
  ] as const) {
    const value = blank(v);
    if (value && !isRealDate(value)) errors.push(`${label} must be a real date in YYYY-MM-DD format.`);
  }
  if (d.validity_kind === 'EXPIRES' && blank(d.issue_date) && blank(d.expiry_date) && d.expiry_date!.trim() < d.issue_date!.trim()) {
    errors.push('Expiry date is before the issue date.');
  }
  return errors;
}

function normalise(d: DocumentInput) {
  return {
    category_code: d.category_code,
    doc_type_code: blank(d.doc_type_code),
    name: d.name.trim(),
    number: blank(d.number),
    issuing_authority: blank(d.issuing_authority),
    issue_date: blank(d.issue_date),
    // Never keep an expiry date on a document that doesn't expire (brief §9).
    expiry_date: d.validity_kind === 'EXPIRES' ? blank(d.expiry_date) : null,
    validity_kind: d.validity_kind,
    revalidation_due: blank(d.revalidation_due),
    refresher_due: blank(d.refresher_due),
    notes: blank(d.notes),
  };
}

export async function getDocument(db: SQLiteDatabase, id: string): Promise<SeafarerDocumentRow | null> {
  return db.getFirstAsync<SeafarerDocumentRow>('SELECT * FROM seafarer_documents WHERE id = ?', id);
}

export async function listDocuments(db: SQLiteDatabase, opts: { includeArchived?: boolean } = {}): Promise<SeafarerDocumentRow[]> {
  return db.getAllAsync<SeafarerDocumentRow>(
    `SELECT * FROM seafarer_documents ${opts.includeArchived ? '' : "WHERE status = 'ACTIVE'"} ORDER BY category_code, name`,
  );
}

export async function searchDocuments(db: SQLiteDatabase, q: DocumentQuery): Promise<SeafarerDocumentRow[]> {
  const where: string[] = [];
  const params: (string | number | null)[] = [];
  const filter = q.filter ?? 'ALL';
  where.push(filter === 'ARCHIVED' ? "status = 'ARCHIVED'" : "status = 'ACTIVE'");
  if (q.text && q.text.trim()) {
    const like = `%${q.text.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    where.push("(name LIKE ? ESCAPE '\\' OR number LIKE ? ESCAPE '\\' OR issuing_authority LIKE ? ESCAPE '\\' OR notes LIKE ? ESCAPE '\\')");
    params.push(like, like, like, like);
  }
  if (q.category) {
    where.push('category_code = ?');
    params.push(q.category);
  }
  if (filter === 'EXPIRED') {
    where.push("validity_kind = 'EXPIRES' AND expiry_date IS NOT NULL AND expiry_date < ?");
    params.push(q.asOf ?? null);
  } else if (filter === 'EXPIRING') {
    where.push("validity_kind = 'EXPIRES' AND expiry_date >= ? AND expiry_date <= date(?, ?)");
    params.push(q.asOf ?? null, q.asOf ?? null, `+${q.withinDays ?? 90} days`);
  } else if (filter === 'NO_EXPIRY') {
    where.push("validity_kind <> 'EXPIRES'");
  }
  return db.getAllAsync<SeafarerDocumentRow>(
    `SELECT * FROM seafarer_documents WHERE ${where.join(' AND ')} ORDER BY expiry_date IS NULL, expiry_date, name`,
    ...params,
  );
}

export async function addDocument(db: SQLiteDatabase, d: DocumentInput): Promise<string> {
  const errors = validateDocument(d);
  if (errors.length) throw new ValidationError(errors.join(' '));
  const n = normalise(d);
  const id = newId();
  await db.runAsync(
    `INSERT INTO seafarer_documents (id, category_code, doc_type_code, name, number, issuing_authority, issue_date, expiry_date,
       validity_kind, revalidation_due, refresher_due, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id, n.category_code, n.doc_type_code, n.name, n.number, n.issuing_authority, n.issue_date, n.expiry_date, n.validity_kind,
    n.revalidation_due, n.refresher_due, n.notes,
  );
  await audit(db, 'DOCUMENT_ADDED', id);
  return id;
}

export async function updateDocument(db: SQLiteDatabase, id: string, d: DocumentInput): Promise<void> {
  const errors = validateDocument(d);
  if (errors.length) throw new ValidationError(errors.join(' '));
  const n = normalise(d);
  await db.runAsync(
    `UPDATE seafarer_documents SET category_code = ?, doc_type_code = ?, name = ?, number = ?, issuing_authority = ?, issue_date = ?,
       expiry_date = ?, validity_kind = ?, revalidation_due = ?, refresher_due = ?, notes = ?, updated_at = ${iso()} WHERE id = ?`,
    n.category_code, n.doc_type_code, n.name, n.number, n.issuing_authority, n.issue_date, n.expiry_date, n.validity_kind,
    n.revalidation_due, n.refresher_due, n.notes, id,
  );
  await audit(db, 'DOCUMENT_UPDATED', id);
}

/** Records a renewal: keeps the old expiry in the history, then updates the document. */
export async function renewDocument(
  db: SQLiteDatabase,
  id: string,
  r: { new_issue_date?: string | null; new_expiry: string; renewed_on: string; notes?: string | null },
): Promise<void> {
  const doc = await getDocument(db, id);
  if (!doc) throw new ValidationError('Document not found.');
  if (doc.validity_kind !== 'EXPIRES') throw new ValidationError('This document has no expiry date to renew.');
  const errors = validateDocument({ ...doc, issue_date: r.new_issue_date ?? doc.issue_date, expiry_date: r.new_expiry });
  if (errors.length) throw new ValidationError(errors.join(' '));
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'INSERT INTO certificate_renewals (id, document_id, previous_expiry, new_expiry, renewed_on, notes) VALUES (?, ?, ?, ?, ?, ?)',
      newId(), id, doc.expiry_date, r.new_expiry, r.renewed_on, blank(r.notes),
    );
    await db.runAsync(
      `UPDATE seafarer_documents SET expiry_date = ?, issue_date = COALESCE(?, issue_date), updated_at = ${iso()} WHERE id = ?`,
      r.new_expiry, blank(r.new_issue_date), id,
    );
  });
  await audit(db, 'DOCUMENT_RENEWED', id);
}

export async function listRenewals(db: SQLiteDatabase, id: string) {
  return db.getAllAsync<{ id: string; previous_expiry: string | null; new_expiry: string | null; renewed_on: string; notes: string | null }>(
    'SELECT id, previous_expiry, new_expiry, renewed_on, notes FROM certificate_renewals WHERE document_id = ? ORDER BY renewed_on DESC',
    id,
  );
}

export async function archiveDocument(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync(`UPDATE seafarer_documents SET status = 'ARCHIVED', updated_at = ${iso()} WHERE id = ?`, id);
  await audit(db, 'DOCUMENT_ARCHIVED', id);
}

export async function unarchiveDocument(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync(`UPDATE seafarer_documents SET status = 'ACTIVE', updated_at = ${iso()} WHERE id = ?`, id);
  await audit(db, 'DOCUMENT_RESTORED', id);
}

/** Audit trail: event names and IDs only, never document contents or numbers. */
export async function audit(db: SQLiteDatabase, event: string, entityId: string): Promise<void> {
  await db.runAsync('INSERT INTO audit_events (id, event, entity_type, entity_id) VALUES (?, ?, ?, ?)', newId(), event, 'document', entityId);
}
