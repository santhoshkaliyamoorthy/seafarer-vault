/// <reference types="node" />
/**
 * @jest-environment node
 */
import { addDocument } from '@/src/data/repositories/documentsRepo';
import { migrateDbIfNeeded } from '@/src/data/schema';
import { openTestDb } from '@/src/data/testing/nodeSqlite';
import { buildJoiningPack } from '@/src/domain/pack/joiningPack';
import { memoryStore, nodeCipher, nodeHasher } from '@/src/security/testing/nodeCrypto';

import { attachmentService } from '../../attachmentService';
import { assemblePackItems, type ImagePrep } from '../assemble';

const PNG = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));

test('documents come out in the chosen order, front before back, decrypted, and build into a PDF', async () => {
  const db = openTestDb();
  await migrateDbIfNeeded(db);
  const att = attachmentService({ db, cipher: nodeCipher(), hasher: nodeHasher, store: memoryStore() });
  const a = await addDocument(db, { category_code: 'PASSPORT', name: 'Passport', validity_kind: 'EXPIRES', expiry_date: '2030-01-01', number: 'TEST-P' });
  const b = await addDocument(db, { category_code: 'YELLOW_FEVER', name: 'Yellow fever', validity_kind: 'LIFETIME' });
  await att.add(a, 'BACK', PNG, 'image/png');
  await att.add(a, 'FRONT', Uint8Array.from([...PNG]), 'image/png');
  await att.add(b, 'FRONT', PNG, 'image/heic');
  const calls: string[] = [];
  const prep: ImagePrep = { prepare: async (bytes, mime) => { calls.push(mime); return { kind: 'png', bytes }; } };

  const items = await assemblePackItems(db, att, [b, a, 'missing'], prep, 'EMAIL');
  expect(items.map((i) => i.title)).toEqual(['Yellow fever', 'Passport']);
  expect(items[0].expiry).toBe('Lifetime');
  expect(items[1].pages).toHaveLength(2);
  expect(calls).toEqual(['image/heic', 'image/png', 'image/png']);

  const pdf = await buildJoiningPack(items, { holderName: 'TEST', holderRank: null, watermark: null, hideNumbers: true, generatedOn: '2026-12-10' });
  expect(pdf.pageCount).toBe(2 + 3);
});
