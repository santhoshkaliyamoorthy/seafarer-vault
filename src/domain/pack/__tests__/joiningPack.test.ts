/// <reference types="node" />
/**
 * @jest-environment node
 */
import { inflateSync } from 'node:zlib';

import { PDFDocument } from 'pdf-lib';

import { buildJoiningPack, safe } from '../joiningPack';

// 1x1 PNG (synthetic).
const PNG = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
const opts = { holderName: 'TEST SEAFARER', holderRank: 'Second Officer', watermark: 'For TEST LINE joining only', hideNumbers: false, generatedOn: '2026-12-10' };

async function twoPagePdf() {
  const d = await PDFDocument.create();
  d.addPage();
  d.addPage();
  return d.save();
}

describe('joining pack', () => {
  test('cover + index + content pages, with correct first-page numbers', async () => {
    const r = await buildJoiningPack([
      { title: 'Passport', number: 'TEST-P-1', expiry: '2030-01-01', pages: [{ kind: 'png', bytes: PNG }, { kind: 'png', bytes: PNG }] },
      { title: 'CoC', number: 'TEST-C-1', expiry: '2028-01-01', pages: [{ kind: 'pdf', bytes: await twoPagePdf() }] },
      { title: 'INDoS', number: null, expiry: null, pages: [] },
    ], opts);
    expect(r.pageCount).toBe(6);
    expect(r.index).toEqual([
      { title: 'Passport', firstPage: 3 },
      { title: 'CoC', firstPage: 5 },
      { title: 'INDoS', firstPage: null },
    ]);
    expect(r.warnings.join(' ')).toMatch(/INDoS/);
    const back = await PDFDocument.load(r.bytes);
    expect(back.getPageCount()).toBe(6);
    expect(back.getTitle()).toBe('Joining documents - TEST SEAFARER');
  });

  test('hidden numbers are not written anywhere in the file', async () => {
    const hex = Buffer.from('TESTSECRET123', 'latin1').toString('hex').toUpperCase();
    const text = async (hide: boolean) => {
      const r = await buildJoiningPack([{ title: 'Passport', number: 'TESTSECRET123', expiry: null, pages: [] }], { ...opts, hideNumbers: hide });
      const raw = Buffer.from(r.bytes);
      // Inflate every content stream and collect the text.
      let all = raw.toString('latin1');
      const re = /stream\r?\n/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(all))) {
        const start = m.index + m[0].length;
        const end = raw.indexOf('endstream', start);
        try { all += inflateSync(raw.subarray(start, end)).toString('latin1'); } catch { /* not deflated */ }
      }
      return all;
    };
    const shown = await text(false);
    expect(shown.includes(hex) || shown.includes('TESTSECRET123')).toBe(true); // positive control
    const hidden = await text(true);
    expect(hidden.includes(hex) || hidden.includes('TESTSECRET123')).toBe(false);
  });

  test('a broken or protected PDF is skipped with a warning, not a crash', async () => {
    const r = await buildJoiningPack([{ title: 'Bad', number: null, expiry: null, pages: [{ kind: 'pdf', bytes: new Uint8Array([1, 2, 3]) }] }], opts);
    expect(r.pageCount).toBe(2);
    expect(r.warnings.join(' ')).toMatch(/could not be added/);
  });

  test('long lists get more index pages', async () => {
    const items = Array.from({ length: 30 }, (_, i) => ({ title: `Doc ${i}`, number: null, expiry: null, pages: [{ kind: 'png' as const, bytes: PNG }] }));
    const r = await buildJoiningPack(items, opts);
    expect(r.pageCount).toBe(1 + 2 + 30);
    expect(r.index[0].firstPage).toBe(4);
  });

  test('non-Latin text is replaced, not fatal', async () => {
    expect(safe('Gómez – 船')).toBe('Gomez ? ?');
    const r = await buildJoiningPack([{ title: 'Pasaporte – 护照', number: null, expiry: null, pages: [] }], { ...opts, holderName: 'Renée 李' });
    expect(r.pageCount).toBe(2);
  });
});
