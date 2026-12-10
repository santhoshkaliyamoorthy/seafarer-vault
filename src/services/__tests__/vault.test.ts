/// <reference types="node" />
/**
 * @jest-environment node
 *
 * Vault: documents repository + encrypted attachments, on real SQLite and real AES-256-GCM.
 */
import {
  addDocument,
  archiveDocument,
  getDocument,
  listRenewals,
  renewDocument,
  searchDocuments,
  unarchiveDocument,
  updateDocument,
  validateDocument,
} from '@/src/data/repositories/documentsRepo';
import { migrateDbIfNeeded } from '@/src/data/schema';
import { openTestDb } from '@/src/data/testing/nodeSqlite';
import { memoryStore, nodeCipher, nodeHasher } from '@/src/security/testing/nodeCrypto';

import { attachmentService, AttachmentError } from '../attachmentService';

const AS_OF = '2026-12-10';
const bytes = (s: string) => new TextEncoder().encode(s);

async function setup() {
  const db = openTestDb();
  await migrateDbIfNeeded(db);
  const store = memoryStore();
  const svc = attachmentService({ db, cipher: nodeCipher(), hasher: nodeHasher, store });
  return { db, store, svc };
}

describe('document validation', () => {
  test.each([
    [{ name: '' }, /document name/],
    [{ issue_date: '2025-02-30' }, /Issue date must be a real date/],
    [{ expiry_date: '10/12/2026' }, /Expiry date must be a real date/],
    [{ issue_date: '2026-01-01', expiry_date: '2025-01-01' }, /before the issue date/],
  ])('%p is rejected', (over, msg) => {
    const errs = validateDocument({ category_code: 'PASSPORT', name: 'Passport', validity_kind: 'EXPIRES', ...over });
    expect(errs.join(' ')).toMatch(msg);
  });

  test('an expiry date is dropped from a no-expiry or lifetime document', async () => {
    const { db } = await setup();
    const id = await addDocument(db, { category_code: 'YELLOW_FEVER', name: 'YF', validity_kind: 'LIFETIME', expiry_date: '2030-01-01' });
    expect((await getDocument(db, id))?.expiry_date).toBeNull();
  });
});

describe('search and filters', () => {
  async function seeded() {
    const s = await setup();
    await addDocument(s.db, { category_code: 'PASSPORT', name: 'Passport', number: 'P-123', validity_kind: 'EXPIRES', expiry_date: '2027-01-15' });
    await addDocument(s.db, { category_code: 'VISA', name: 'US C1/D visa', validity_kind: 'EXPIRES', expiry_date: '2026-11-30' });
    await addDocument(s.db, { category_code: 'COC', name: 'CoC Chief Mate', issuing_authority: 'DG Shipping', validity_kind: 'EXPIRES', expiry_date: '2030-01-01' });
    await addDocument(s.db, { category_code: 'YELLOW_FEVER', name: 'Yellow fever', validity_kind: 'LIFETIME' });
    const old = await addDocument(s.db, { category_code: 'BST', name: '100% old BST_cert', validity_kind: 'NO_EXPIRY' });
    await archiveDocument(s.db, old);
    return { ...s, old };
  }

  test('text search covers name, number and authority', async () => {
    const { db } = await seeded();
    expect((await searchDocuments(db, { text: 'p-12' })).map((d) => d.name)).toEqual(['Passport']);
    expect((await searchDocuments(db, { text: 'dg ship' })).map((d) => d.name)).toEqual(['CoC Chief Mate']);
  });

  test('LIKE wildcards in the search text are taken literally', async () => {
    const { db, old } = await seeded();
    await unarchiveDocument(db, old);
    expect((await searchDocuments(db, { text: '100%' })).map((d) => d.name)).toEqual(['100% old BST_cert']);
    expect(await searchDocuments(db, { text: '_' })).toHaveLength(1);
  });

  test('expired, expiring, no-expiry and archived filters', async () => {
    const { db } = await seeded();
    expect((await searchDocuments(db, { filter: 'EXPIRED', asOf: AS_OF })).map((d) => d.name)).toEqual(['US C1/D visa']);
    expect((await searchDocuments(db, { filter: 'EXPIRING', asOf: AS_OF, withinDays: 90 })).map((d) => d.name)).toEqual(['Passport']);
    expect((await searchDocuments(db, { filter: 'NO_EXPIRY' })).map((d) => d.name)).toEqual(['Yellow fever']);
    expect((await searchDocuments(db, { filter: 'ARCHIVED' })).map((d) => d.name)).toEqual(['100% old BST_cert']);
    expect(await searchDocuments(db, { category: 'COC' })).toHaveLength(1);
  });
});

describe('edit and renewal history', () => {
  test('editing changes the document; renewing keeps the old expiry in history', async () => {
    const { db } = await setup();
    const id = await addDocument(db, { category_code: 'MEDICAL', name: 'Medical', validity_kind: 'EXPIRES', issue_date: '2025-12-01', expiry_date: '2026-12-01' });
    await updateDocument(db, id, { category_code: 'MEDICAL', name: 'Medical (DG approved)', validity_kind: 'EXPIRES', issue_date: '2025-12-01', expiry_date: '2026-12-01' });
    await renewDocument(db, id, { new_issue_date: '2026-12-05', new_expiry: '2027-12-04', renewed_on: '2026-12-05' });
    const doc = await getDocument(db, id);
    expect(doc).toMatchObject({ name: 'Medical (DG approved)', issue_date: '2026-12-05', expiry_date: '2027-12-04' });
    expect(await listRenewals(db, id)).toEqual([expect.objectContaining({ previous_expiry: '2026-12-01', new_expiry: '2027-12-04' })]);
  });

  test('a lifetime document cannot be renewed', async () => {
    const { db } = await setup();
    const id = await addDocument(db, { category_code: 'YELLOW_FEVER', name: 'YF', validity_kind: 'LIFETIME' });
    await expect(renewDocument(db, id, { new_expiry: '2030-01-01', renewed_on: AS_OF })).rejects.toThrow(/no expiry date/);
  });

  test('audit events record IDs only, never document numbers', async () => {
    const { db } = await setup();
    await addDocument(db, { category_code: 'PASSPORT', name: 'Passport', number: 'SECRET-999', validity_kind: 'EXPIRES' });
    const rows = await db.getAllAsync<Record<string, unknown>>('SELECT * FROM audit_events');
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toMatch(/SECRET-999|Passport/);
  });
});

describe('encrypted attachments', () => {
  async function withDoc() {
    const s = await setup();
    const docId = await addDocument(s.db, { category_code: 'PASSPORT', name: 'Passport', validity_kind: 'EXPIRES' });
    return { ...s, docId };
  }

  test('files are stored encrypted and read back intact', async () => {
    const { svc, store, docId } = await withDoc();
    const plain = bytes('%PDF-1.4 synthetic passport scan');
    const row = await svc.add(docId, 'PDF', plain, 'application/pdf');
    const onDisk = store.files.get(row.file_path)!;
    expect(Buffer.from(onDisk).includes(Buffer.from('synthetic passport'))).toBe(false);
    expect(onDisk.byteLength).toBe(plain.byteLength + 12 + 16);
    expect(await svc.read(row)).toEqual(plain);
    expect(row).toMatchObject({ encrypted: 1, byte_size: plain.byteLength, sha256: expect.stringMatching(/^[0-9a-f]{64}$/) });
  });

  test('tampered files fail to decrypt', async () => {
    const { svc, store, docId } = await withDoc();
    const row = await svc.add(docId, 'FRONT', bytes('front image'), 'image/jpeg');
    const f = store.files.get(row.file_path)!;
    f[20] ^= 0xff;
    await expect(svc.read(row)).rejects.toThrow();
  });

  test('a different key cannot read the file', async () => {
    const { db, store, svc, docId } = await withDoc();
    const row = await svc.add(docId, 'FRONT', bytes('front image'), 'image/jpeg');
    const other = attachmentService({ db, cipher: nodeCipher(), hasher: nodeHasher, store });
    await expect(other.read(row)).rejects.toThrow();
  });

  test('a new front image replaces the old one and its file is removed', async () => {
    const { svc, store, docId } = await withDoc();
    const first = await svc.add(docId, 'FRONT', bytes('v1'), 'image/jpeg');
    await svc.add(docId, 'FRONT', bytes('v2'), 'image/jpeg');
    await svc.add(docId, 'BACK', bytes('back'), 'image/jpeg');
    const list = await svc.list(docId);
    expect(list.map((a) => a.kind).sort()).toEqual(['BACK', 'FRONT']);
    expect(store.exists(first.file_path)).toBe(false);
  });

  test('duplicate content is detected across documents', async () => {
    const { db, svc, docId } = await withDoc();
    await svc.add(docId, 'PDF', bytes('same file'), 'application/pdf');
    const other = await addDocument(db, { category_code: 'VISA', name: 'Visa', validity_kind: 'EXPIRES' });
    expect(await svc.findDuplicates(bytes('same file'))).toEqual([{ document_id: docId, name: 'Passport' }]);
    expect(await svc.findDuplicates(bytes('different'))).toEqual([]);
    expect(other).toBeTruthy();
  });

  test('unsupported, empty and oversized files are refused', async () => {
    const { svc, docId } = await withDoc();
    await expect(svc.add(docId, 'PDF', bytes('x'), 'text/html')).rejects.toBeInstanceOf(AttachmentError);
    await expect(svc.add(docId, 'PDF', new Uint8Array(0), 'application/pdf')).rejects.toThrow(/empty/);
    await expect(svc.add(docId, 'PDF', new Uint8Array(25 * 1024 * 1024 + 1), 'application/pdf')).rejects.toThrow(/25 MB/);
  });

  test('no orphan file is left if the database write fails', async () => {
    const { svc, store } = await withDoc();
    await expect(svc.add('missing-doc', 'PDF', bytes('x'), 'application/pdf')).rejects.toThrow(/FOREIGN KEY/);
    expect(store.files.size).toBe(0);
  });

  test('deleting a document removes its rows, files and renewal history', async () => {
    const { db, svc, store, docId } = await withDoc();
    await svc.add(docId, 'FRONT', bytes('a'), 'image/jpeg');
    await svc.add(docId, 'PAGE', bytes('b'), 'image/png', 1);
    await db.runAsync("UPDATE seafarer_documents SET expiry_date = '2026-01-01' WHERE id = ?", docId);
    await renewDocument(db, docId, { new_expiry: '2031-01-01', renewed_on: AS_OF });
    await svc.deleteDocument(docId);
    expect(store.files.size).toBe(0);
    expect(await getDocument(db, docId)).toBeNull();
    expect((await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM document_attachments'))?.n).toBe(0);
    expect((await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM certificate_renewals'))?.n).toBe(0);
  });
});
