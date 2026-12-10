/// <reference types="node" />
/**
 * @jest-environment node
 *
 * Performance budgets on synthetic data larger than a real career (a seafarer
 * has ~30–80 contracts and ~40–100 documents). Budgets are generous so CI noise
 * does not fail them; measured times are printed for the test report.
 */
import { addDocument, searchDocuments } from '@/src/data/repositories/documentsRepo';
import { migrateDbIfNeeded } from '@/src/data/schema';
import { openTestDb } from '@/src/data/testing/nodeSqlite';
import { buildJoiningPack } from '@/src/domain/pack/joiningPack';
import { reminderSchedule } from '@/src/domain/planning/reminders';
import { planRenewals, type PlannerDoc } from '@/src/domain/planning/renewalPlanner';
import { analyseService, estimateEligibilityDate, findIssues } from '@/src/domain/seatime/analysis';
import { CONVENTIONS } from '@/src/domain/seatime/conventions';
import { checkMasterFgEligibility, fromDayNumber, toDayNumber, type SeaServiceLog } from '@/src/domain/seatime/seaTimeEngine';

const results: string[] = [];
afterAll(() => console.log(`PERF\n${results.join('\n')}`));

async function time<T>(label: string, budgetMs: number, fn: () => Promise<T> | T): Promise<T> {
  const t0 = performance.now();
  const r = await fn();
  const ms = performance.now() - t0;
  results.push(`${label}: ${ms.toFixed(1)} ms (budget ${budgetMs} ms)`);
  expect(ms).toBeLessThan(budgetMs);
  return r;
}

const START = toDayNumber('1995-01-01');
const contracts = Array.from({ length: 300 }, (_, i) => {
  const on = START + i * 40;
  return { id: `c${i}`, vesselKey: `v${i % 50}`, vesselName: `TEST ${i % 50}`, vesselType: 'BULK_CARRIER', rank: i % 3 ? 'SECOND_OFFICER' : 'CHIEF_OFFICER', signOn: fromDayNumber(on), signOff: fromDayNumber(on + 35), expectedSignOff: null, isDgsVerified: true };
});
const logs: SeaServiceLog[] = contracts.map((c) => ({ id: c.id, rank: c.rank as SeaServiceLog['rank'], signOn: c.signOn, signOff: c.signOff!, vesselType: 'BULK_CARRIER', grossTonnage: 30_000, isDgsVerified: true }));
const docs: PlannerDoc[] = Array.from({ length: 1000 }, (_, i) => ({
  id: `d${i}`, category_code: ['PASSPORT', 'MEDICAL', 'COC', 'COP', 'VISA'][i % 5], name: `TEST ${i}`, expiry_date: fromDayNumber(toDayNumber('2027-01-01') + i), validity_kind: 'EXPIRES', revalidation_due: null, refresher_due: null, status: 'ACTIVE',
}));

test('sea-time analysis of 300 contracts', async () => {
  await time('analyseService, 300 contracts', 500, () => analyseService(contracts, '2026-12-10', CONVENTIONS[0]));
  await time('findIssues, 300 contracts', 500, () => findIssues(contracts, '2026-12-10'));
});

test('eligibility-date estimate over 300 contracts', async () => {
  const q = { cocs: [{ grade: 'SECOND_MATE_FG' as const, issueDate: '1996-01-01' }, { grade: 'CHIEF_MATE_FG' as const, issueDate: '2026-11-01' }] };
  await time('estimateEligibilityDate (Master), 300 contracts', 3000, () =>
    estimateEligibilityDate(logs, [], [], '2026-12-10', '2032-12-10', (l, d) => checkMasterFgEligibility(q, l, { asOf: d })));
});

test('renewal plan and reminders for 1000 documents', async () => {
  await time('planRenewals, 1000 documents', 500, () => planRenewals(docs, { asOf: '2026-12-10', horizonDays: 3650 }));
  await time('reminderSchedule, 1000 documents', 500, () => reminderSchedule(docs, [180, 120, 90, 60, 30, 15, 7, 1, 0], '2026-12-10'));
});

test('vault search over 2000 documents in SQLite', async () => {
  const db = openTestDb();
  await migrateDbIfNeeded(db);
  await db.withTransactionAsync(async () => {
    for (let i = 0; i < 2000; i++) {
      await addDocument(db, { category_code: 'COP', name: `TEST course ${i}`, validity_kind: 'EXPIRES', expiry_date: fromDayNumber(toDayNumber('2026-01-01') + i), number: `TEST-${i}` });
    }
  });
  const r = await time('searchDocuments text, 2000 rows', 200, () => searchDocuments(db, { text: 'course 19' }));
  expect(r.length).toBeGreaterThan(0);
  await time('searchDocuments EXPIRING filter, 2000 rows', 200, () => searchDocuments(db, { filter: 'EXPIRING', asOf: '2026-12-10' }));
});

test('joining pack with 40 single-page documents', async () => {
  const PNG = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
  const items = Array.from({ length: 40 }, (_, i) => ({ title: `TEST ${i}`, number: null, expiry: null, pages: [{ kind: 'png' as const, bytes: PNG }] }));
  await time('buildJoiningPack, 40 documents', 3000, () => buildJoiningPack(items, { holderName: 'TEST', holderRank: null, watermark: 'TEST', hideNumbers: false, generatedOn: '2026-12-10' }));
});
