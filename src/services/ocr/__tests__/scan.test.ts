/// <reference types="node" />
/**
 * @jest-environment node
 *
 * Scan flow and save-with-evidence, on real SQLite and real AES-256-GCM.
 * Fake scanner and OCR; synthetic text only.
 */
import { addDocument } from '@/src/data/repositories/documentsRepo';
import { DuplicateServiceError, listSeaService } from '@/src/data/repositories/seaServiceRepo';
import { migrateDbIfNeeded } from '@/src/data/schema';
import { openTestDb } from '@/src/data/testing/nodeSqlite';
import { toServiceDraft } from '@/src/domain/ocr/toServiceDraft';
import { extractCdcFields } from '@/src/domain/ocr/cdcExtractor';
import { memoryStore, nodeCipher, nodeHasher } from '@/src/security/testing/nodeCrypto';
import { emptyService } from '@/src/ui/ServiceForm';

import { attachmentService } from '../../attachmentService';
import type { DocumentScanner, TextRecognizer } from '../ports';
import { runScan } from '../scanFlow';
import { listServiceEvidence, pagesAlreadyStored, saveScannedService } from '../saveScannedService';

const PAGE = `
SYNTHETIC TEST DISCHARGE BOOK
Name of Ship: KONKAN PRIDE
IMO No: 9074729
Rank / Capacity: Second Officer
Date of Engagement: 03/01/2025
Date of Discharge: 14/07/2025
`;
const bytes = (s: string) => new TextEncoder().encode(s);

async function setup() {
  const db = openTestDb();
  await migrateDbIfNeeded(db);
  const store = memoryStore();
  const att = attachmentService({ db, cipher: nodeCipher(), hasher: nodeHasher, store });
  return { db, store, att };
}

const scanner = (uris: string[] | null): DocumentScanner => ({ scan: async () => (uris ? uris.map((uri) => ({ uri })) : null) });
const recognizer = (byUri: Record<string, string>): TextRecognizer => ({
  recognize: async (uri) => {
    if (!(uri in byUri)) throw new Error('unreadable');
    return byUri[uri];
  },
});

describe('toServiceDraft', () => {
  test('fills only what was read, marks the record as OCR and explains each field', () => {
    const d = toServiceDraft(extractCdcFields(PAGE), emptyService('DECK', 'IN_DGS'));
    expect(d.vessel.name).toBe('KONKAN PRIDE');
    expect(d.vessel.imo_number).toBe('9074729');
    expect(d.service.rank).toBe('SECOND_OFFICER');
    expect(d.service.sign_on).toBe('2025-01-03');
    expect(d.service.sign_off).toBe('2025-07-14');
    expect(d.service.source).toBe('OCR');
    expect(d.vessel.gross_tonnage).toBeNull();
    expect(d.notes.name).toMatch(/high confidence/);
    expect(d.filled).toBe(5);
  });

  test('an engine rank switches the department to the rank, not the profile', () => {
    const d = toServiceDraft(extractCdcFields('Rank: Third Engineer'), emptyService('DECK', 'IN_DGS'));
    expect(d.service.department).toBe('ENGINE');
    expect(d.service.rank).toBe('THIRD_ENGINEER');
  });

  test('nothing readable leaves the form empty', () => {
    const d = toServiceDraft(extractCdcFields('lorem ipsum'), emptyService('DECK', 'IN_DGS'));
    expect(d.filled).toBe(0);
    expect(d.vessel.name).toBe('');
    expect(d.service.sign_on).toBe('');
  });
});

describe('runScan', () => {
  const readBytes = async (uri: string) => bytes(`image:${uri}`);

  test('cancel returns null', async () => {
    expect(await runScan({ scanner: scanner(null), recognizer: recognizer({}), readBytes }, emptyService('DECK', 'IN_DGS'))).toBeNull();
  });

  test('joins pages, keeps unreadable pages as evidence and warns', async () => {
    const r = await runScan(
      { scanner: scanner(['file:///a.jpg', 'file:///b.jpg']), recognizer: recognizer({ 'file:///a.jpg': PAGE }), readBytes },
      emptyService('DECK', 'IN_DGS'),
    );
    expect(r!.pages).toHaveLength(2);
    expect(r!.pages[0].mime).toBe('image/jpeg');
    expect(r!.draft.vessel.name).toBe('KONKAN PRIDE');
    expect(r!.draft.warnings[0]).toMatch(/no readable text/);
    expect(r!.noText).toBe(false);
  });

  test('at most 4 pages are taken', async () => {
    const uris = ['1', '2', '3', '4', '5', '6'].map((n) => `file:///${n}.png`);
    const r = await runScan({ scanner: scanner(uris), recognizer: recognizer({}), readBytes }, emptyService('DECK', 'IN_DGS'));
    expect(r!.pages).toHaveLength(4);
    expect(r!.pages[0].mime).toBe('image/png');
    expect(r!.noText).toBe(true);
  });
});

describe('saveScannedService', () => {
  const draft = () => toServiceDraft(extractCdcFields(PAGE), emptyService('DECK', 'IN_DGS'));
  const pages = [{ bytes: bytes('page-1'), mime: 'image/jpeg' }, { bytes: bytes('page-2'), mime: 'image/jpeg' }];

  test('saves the contract as OCR and keeps the pages encrypted on a new evidence document', async () => {
    const { db, store, att } = await setup();
    const d = draft();
    const saved = await saveScannedService(db, att, d.vessel, d.service, pages);
    const rows = await listSeaService(db);
    expect(rows).toHaveLength(1);
    expect(rows[0].source).toBe('OCR');
    const doc = await db.getFirstAsync<{ category_code: string; validity_kind: string; expiry_date: string | null }>(
      'SELECT category_code, validity_kind, expiry_date FROM seafarer_documents WHERE id = ?', saved.evidenceDocumentId);
    expect(doc).toEqual({ category_code: 'OTHER', validity_kind: 'NO_EXPIRY', expiry_date: null });
    const ev = await listServiceEvidence(db, saved.serviceId);
    expect(ev).toHaveLength(2);
    // Stored bytes are ciphertext, and decrypt back to the page.
    const list = await att.list(saved.evidenceDocumentId);
    expect(Buffer.from(await store.read(list[0].file_path)).includes(Buffer.from('page-1'))).toBe(false);
    expect(new TextDecoder().decode(await att.read(list[0]))).toBe('page-1');
  });

  test('pages go on the linked CDC when there is one', async () => {
    const { db, att } = await setup();
    const cdc = await addDocument(db, { category_code: 'CDC', name: 'CDC', validity_kind: 'EXPIRES', expiry_date: '2030-01-01', number: 'TEST-CDC-1' });
    const d = draft();
    const saved = await saveScannedService(db, att, d.vessel, { ...d.service, cdc_document_id: cdc }, pages);
    expect(saved.evidenceDocumentId).toBe(cdc);
    expect((await att.list(cdc)).map((a) => a.page_index)).toEqual([0, 1]);
  });

  test('a duplicate contract is refused before any file is written', async () => {
    const { db, store, att } = await setup();
    const d = draft();
    await saveScannedService(db, att, d.vessel, d.service, pages);
    const files = store.files.size;
    await expect(saveScannedService(db, att, d.vessel, d.service, pages)).rejects.toBeInstanceOf(DuplicateServiceError);
    expect(store.files.size).toBe(files);
    expect(await listSeaService(db)).toHaveLength(1);
  });

  test('a failed page rolls back the contract, the evidence document and the files', async () => {
    const { db, store, att } = await setup();
    const d = draft();
    await expect(
      saveScannedService(db, att, d.vessel, d.service, [pages[0], { bytes: bytes('x'), mime: 'text/html' }]),
    ).rejects.toThrow(/Unsupported file type/);
    expect(await listSeaService(db)).toHaveLength(0);
    expect(await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) n FROM seafarer_documents')).toEqual({ n: 0 });
    expect(await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) n FROM document_attachments')).toEqual({ n: 0 });
    expect(store.files.size).toBe(0);
  });

  test('pages scanned before are reported by document name', async () => {
    const { db, att } = await setup();
    const d = draft();
    await saveScannedService(db, att, d.vessel, d.service, pages);
    expect(await pagesAlreadyStored(att, [pages[1]])).toEqual(['Sea-service scan: KONKAN PRIDE 2025-01-03']);
    expect(await pagesAlreadyStored(att, [{ bytes: bytes('new'), mime: 'image/jpeg' }])).toEqual([]);
  });
});
