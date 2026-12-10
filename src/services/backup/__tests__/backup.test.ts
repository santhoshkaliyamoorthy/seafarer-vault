/// <reference types="node" />
/**
 * @jest-environment node
 *
 * Backup and restore on real SQLite, real AES-256-GCM and real scrypt (small N for speed).
 */
import { scryptAsync } from '@noble/hashes/scrypt.js';

import { addDocument, listDocuments } from '@/src/data/repositories/documentsRepo';
import { addSeaService, listSeaService } from '@/src/data/repositories/seaServiceRepo';
import { migrateDbIfNeeded } from '@/src/data/schema';
import { openTestDb } from '@/src/data/testing/nodeSqlite';
import { memoryStore, nodeCipher, nodeHasher } from '@/src/security/testing/nodeCrypto';
import { emptyService } from '@/src/ui/ServiceForm';

import { attachmentService } from '../../attachmentService';
import { createBackup, restoreBackup, type BackupDeps } from '../backup';
import { BackupError, readContainer, writeContainer } from '../format';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const nodeCrypto = require('node:crypto');
const PASS = 'correct horse battery';

async function device() {
  const db = openTestDb();
  await migrateDbIfNeeded(db);
  const store = memoryStore();
  const fileCipher = nodeCipher();
  const deps: BackupDeps = {
    db, fileCipher, store,
    // Real scrypt, reduced cost in tests only.
    kdf: (p, salt, o) => scryptAsync(p, salt, { ...o, N: 1 << 10 }),
    cipherFor: (k) => nodeCipher(k),
    randomBytes: (n) => new Uint8Array(nodeCrypto.randomBytes(n)),
    now: () => new Date('2026-12-10T10:00:00Z'),
  };
  const att = attachmentService({ db, cipher: fileCipher, hasher: nodeHasher, store });
  return { db, store, deps, att };
}

async function seeded() {
  const dev = await device();
  const docId = await addDocument(dev.db, { category_code: 'PASSPORT', name: 'Passport', validity_kind: 'EXPIRES', expiry_date: '2030-01-01', number: 'TEST-P-1' });
  await dev.att.add(docId, 'FRONT', new TextEncoder().encode('front-image'), 'image/jpeg');
  const f = emptyService('DECK', 'IN_DGS');
  await addSeaService(dev.db, { ...f.vessel, name: 'TEST VESSEL' }, { ...f.service, rank: 'SECOND_OFFICER' as never, sign_on: '2025-01-01', sign_off: '2025-06-30' });
  return dev;
}

describe('backup', () => {
  test('round trip to a new device restores documents, files and sea service', async () => {
    const a = await seeded();
    const { bytes, documents, files } = await createBackup(a.deps, PASS);
    expect([documents, files]).toEqual([1, 1]);
    // File contents are not readable in the backup.
    expect(Buffer.from(bytes).includes(Buffer.from('front-image'))).toBe(false);
    expect(Buffer.from(bytes).includes(Buffer.from('TEST-P-1'))).toBe(false);

    const b = await device(); // different file key
    const r = await restoreBackup(b.deps, bytes, PASS);
    expect(r).toEqual({ documents: 1, files: 1 });
    const docs = await listDocuments(b.db);
    expect(docs.map((d) => d.number)).toEqual(['TEST-P-1']);
    const [row] = await b.att.list(docs[0].id);
    expect(new TextDecoder().decode(await b.att.read(row))).toBe('front-image');
    expect((await listSeaService(b.db))[0].vessel_name).toBe('TEST VESSEL');
  });

  test('a wrong passphrase changes nothing', async () => {
    const a = await seeded();
    const { bytes } = await createBackup(a.deps, PASS);
    const b = await seeded();
    const before = b.store.files.size;
    await expect(restoreBackup(b.deps, bytes, 'wrong passphrase!')).rejects.toThrow(/Wrong passphrase/);
    expect(b.store.files.size).toBe(before);
    expect(await listDocuments(b.db)).toHaveLength(1);
  });

  test('a tampered file section is refused and leaves the vault as it was', async () => {
    const a = await seeded();
    const { bytes } = await createBackup(a.deps, PASS);
    const bad = Uint8Array.from(bytes);
    bad[bad.length - 5] ^= 0xff; // flip a byte in the last file section
    const b = await seeded();
    const before = b.store.files.size;
    await expect(restoreBackup(b.deps, bad, PASS)).rejects.toThrow(/damaged/);
    expect(b.store.files.size).toBe(before);
  });

  test('weak passphrases are refused', async () => {
    const a = await seeded();
    await expect(createBackup(a.deps, 'short')).rejects.toBeInstanceOf(BackupError);
    await expect(createBackup(a.deps, 'aaaaaaaaaaaa')).rejects.toBeInstanceOf(BackupError);
  });

  test('unknown columns and tables in a crafted backup are ignored; bad values are refused', async () => {
    const a = await seeded();
    const { bytes } = await createBackup(a.deps, PASS);
    const { header, sections } = readContainer(bytes);
    // Re-encrypt a modified manifest with the same passphrase-derived key.
    const key = await a.deps.kdf(PASS, Uint8Array.from(Buffer.from(header.kdf.salt, 'base64')), { N: header.kdf.N, r: 8, p: 1, dkLen: 32 });
    const c = nodeCipher(key);
    const m = JSON.parse(new TextDecoder().decode(await c.decrypt(sections[0])));
    m.tables.seafarer_documents[0].evil_column = 'x';
    m.tables.sqlite_master = [{ sql: 'DROP TABLE x' }];
    const crafted = writeContainer(header, [await c.encrypt(new TextEncoder().encode(JSON.stringify(m))), ...sections.slice(1)]);
    const b = await device();
    await restoreBackup(b.deps, crafted, PASS);
    expect(await listDocuments(b.db)).toHaveLength(1);

    m.tables.seafarer_documents[0].notes = { nested: true };
    const bad = writeContainer(header, [await c.encrypt(new TextEncoder().encode(JSON.stringify(m))), ...sections.slice(1)]);
    const d2 = await device();
    await expect(restoreBackup(d2.deps, bad, PASS)).rejects.toThrow(/damaged/);
    expect(d2.store.files.size).toBe(0);
  });

  test('not a backup, truncated, newer format', async () => {
    const a = await seeded();
    const { bytes } = await createBackup(a.deps, PASS);
    expect(() => readContainer(new TextEncoder().encode('hello world'))).toThrow(/not a SeafarerVault backup/);
    expect(() => readContainer(bytes.subarray(0, bytes.length - 10))).toThrow(/damaged|incomplete/);
    const { header, sections } = readContainer(bytes);
    expect(() => readContainer(writeContainer({ ...header, version: 99 }, sections))).toThrow(/newer version/);
    expect(() => readContainer(writeContainer({ ...header, kdf: { ...header.kdf, N: 2 } }, sections))).toThrow(/unsupported/);
  });
});
