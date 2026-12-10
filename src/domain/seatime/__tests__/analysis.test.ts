import { analyseService, countedPeriod, estimateEligibilityDate, findIssues, type ServiceRecordInput } from '../analysis';
import { CONVENTIONS, conventionFor } from '../conventions';
import { checkMasterFgEligibility, periodBreakdown, type SeaServiceLog } from '../seaTimeEngine';

const AS_OF = '2026-12-10';
const IN = conventionFor('IN_DGS');
let n = 0;
const rec = (on: string, off: string | null, over: Partial<ServiceRecordInput> = {}): ServiceRecordInput => ({
  id: `r${++n}`, vesselKey: `v${n}`, vesselName: `MV ${n}`, vesselType: 'BULK_CARRIER', rank: 'SECOND_OFFICER',
  signOn: on, signOff: off, expectedSignOff: null, isDgsVerified: true, ...over,
});

describe('periodBreakdown', () => {
  test('03 Jan to 02 Jul is 6 whole months and 0 days', () => {
    expect(periodBreakdown({ start: '2025-01-03', end: '2025-07-02' })).toEqual({ wholeMonths: 6, residualDays: 0, totalDays: 181 });
  });
  test('10 Mar to 20 Apr is 1 month and 11 days', () => {
    expect(periodBreakdown({ start: '2025-03-10', end: '2025-04-20' })).toEqual({ wholeMonths: 1, residualDays: 11, totalDays: 42 });
  });
});

describe('countedPeriod', () => {
  test('ongoing is counted to today; future is not counted; inverted is not counted', () => {
    expect(countedPeriod({ signOn: '2026-10-01', signOff: null }, AS_OF)).toEqual({ start: '2026-10-01', end: AS_OF });
    expect(countedPeriod({ signOn: '2027-01-01', signOff: null }, AS_OF)).toBeNull();
    expect(countedPeriod({ signOn: '2026-05-01', signOff: '2026-04-01' }, AS_OF)).toBeNull();
  });
  test('a sign-off after today is counted only to today', () => {
    expect(countedPeriod({ signOn: '2026-11-01', signOff: '2027-03-01' }, AS_OF)?.end).toBe(AS_OF);
  });
  test('exclusive end-date convention drops the sign-off day', () => {
    expect(countedPeriod({ signOn: '2026-01-01', signOff: '2026-01-31' }, AS_OF, false)).toEqual({ start: '2026-01-01', end: '2026-01-30' });
    expect(countedPeriod({ signOn: '2026-01-01', signOff: '2026-01-01' }, AS_OF, false)).toBeNull();
  });
});

describe('findIssues', () => {
  test('flags duplicates, overlaps, future, ongoing, overdue sign-off and bad order', () => {
    const a = rec('2025-01-01', '2025-03-31', { vesselKey: 'X', vesselName: 'MV X' });
    const dup = rec('2025-01-01', '2025-03-31', { vesselKey: 'X', vesselName: 'MV X' });
    const overlap = rec('2025-03-15', '2025-05-31');
    const future = rec('2027-02-01', null);
    const ongoing = rec('2026-11-01', null);
    const overdue = rec('2026-06-01', null, { expectedSignOff: '2026-11-30' });
    const bad = rec('2026-05-01', '2026-04-01');
    const kinds = findIssues([a, dup, overlap, future, ongoing, overdue, bad], AS_OF).map((i) => i.kind).sort();
    expect(kinds).toEqual(['DUPLICATE', 'END_BEFORE_START', 'FUTURE_SIGN_ON', 'ONGOING', 'OVERLAP', 'OVERLAP', 'OVERLAP', 'PAST_EXPECTED_SIGN_OFF'].sort());
  });

  test('a clean history has no issues', () => {
    expect(findIssues([rec('2024-01-01', '2024-06-30'), rec('2024-08-01', '2024-12-31')], AS_OF)).toEqual([]);
  });
});

describe('analyseService', () => {
  test('totals, Y/M/D, verified split, by rank and vessel type', () => {
    const records = [
      rec('2023-01-03', '2023-07-02', { rank: 'SECOND_OFFICER', vesselType: 'OIL_TANKER' }),
      rec('2024-01-01', '2024-12-31', { rank: 'CHIEF_OFFICER', isDgsVerified: false }),
      rec('2025-03-01', '2025-03-31', { rank: 'CHIEF_OFFICER' }),
    ];
    const a = analyseService(records, AS_OF, IN);
    expect(a.total.calendar).toMatchObject({ months: 19, days: 0 });
    expect(a.ymd).toEqual({ years: 1, months: 7, days: 0 });
    expect(a.unverified.calendar.months).toBe(12);
    expect(a.byRank.CHIEF_OFFICER.calendar.months).toBe(13);
    expect(a.byVesselType.OIL_TANKER.calendar.months).toBe(6);
    expect(a.contracts.map((c) => [c.wholeMonths, c.residualDays])).toEqual([[6, 0], [12, 0], [1, 0]]);
  });

  test('flat-30 convention gives a different month count for the same days', () => {
    const records = [rec('2025-02-01', '2025-02-28')];
    expect(analyseService(records, AS_OF, IN).ymd).toEqual({ years: 0, months: 1, days: 0 });
    const flat = CONVENTIONS.find((c) => c.code === 'FLAT_30')!;
    expect(analyseService(records, AS_OF, flat).ymd).toEqual({ years: 0, months: 0, days: 28 });
    expect(analyseService(records, AS_OF, flat).total.totalDays).toBe(28);
  });

  test('an unknown administration is marked unverified', () => {
    expect(conventionFor('PA').status).toBe('UNVERIFIED');
    expect(conventionFor('IN_DGS').status).toBe('VERIFIED');
  });

  test('time-zone independence: dates are calendar strings, not instants', () => {
    const before = process.env.TZ;
    process.env.TZ = 'Pacific/Kiritimati';
    const a = analyseService([rec('2024-02-28', '2024-03-01')], AS_OF, IN);
    process.env.TZ = before;
    expect(a.total.totalDays).toBe(3);
  });
});

describe('estimateEligibilityDate', () => {
  const q = { cocs: [{ grade: 'SECOND_MATE_FG' as const, issueDate: '2018-01-01' }, { grade: 'CHIEF_MATE_FG' as const, issueDate: '2021-01-01' }] };
  const check = (logs: SeaServiceLog[], asOf: string) => checkMasterFgEligibility(q, logs, { asOf });
  const log = (id: string, on: string, off: string, rank: SeaServiceLog['rank'] = 'SECOND_OFFICER'): SeaServiceLog => ({
    id, signOn: on, signOff: off, rank, vesselType: 'BULK_CARRIER', grossTonnage: 40_000, isDgsVerified: true,
  });

  test('ongoing contract: the date it reaches 30 months with C/O credit', () => {
    // 18 months 2/O + C/O from 2026-06-01 ongoing. Needs 12 C/O months for 30 total.
    // On 2027-05-30 the contract is 11 whole months + 30 leftover days, and under the
    // STCW definition 30 leftover days make a month, so 12 months are reached a day
    // before the calendar anniversary.
    const logs = [log('a', '2018-01-01', '2019-06-30'), log('b', '2026-06-01', AS_OF, 'CHIEF_OFFICER')];
    const d = estimateEligibilityDate(logs, [{ id: 'b', expectedSignOff: null }], [], AS_OF, '2030-12-31', check);
    expect(d).toBe('2027-05-30');
  });

  test('stops at the expected sign-off; a planned contract can close the gap', () => {
    const logs = [log('a', '2018-01-01', '2019-06-30'), log('b', '2026-06-01', AS_OF, 'CHIEF_OFFICER')];
    const ongoing = [{ id: 'b', expectedSignOff: '2026-12-31' }];
    expect(estimateEligibilityDate(logs, ongoing, [], AS_OF, '2030-12-31', check)).toBeNull();
    const planned = [log('p', '2027-03-01', '2027-11-30', 'CHIEF_OFFICER')];
    // 7 C/O months by 2026-12-31; 5 more from 2027-03-01 = 4 whole months + 30 days on 2027-07-30.
    expect(estimateEligibilityDate(logs, ongoing, planned, AS_OF, '2030-12-31', check)).toBe('2027-07-30');
  });

  test('already eligible returns the as-of date', () => {
    const logs = [log('a', '2018-01-01', '2020-12-31'), log('b', '2021-01-01', '2021-12-31')];
    expect(estimateEligibilityDate(logs, [], [], AS_OF, '2030-12-31', check)).toBe(AS_OF);
  });
});
