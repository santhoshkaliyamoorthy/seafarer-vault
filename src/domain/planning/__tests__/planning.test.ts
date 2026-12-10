import { foldLine, escapeText, renewalCalendar } from '../ics';
import { MAX_SCHEDULED, reminderSchedule } from '../reminders';
import { contractEnd, joiningReadiness, planRenewals, validUntil, type PlannerDoc } from '../renewalPlanner';

const AS_OF = '2026-12-10';
const doc = (id: string, category_code: string, expiry_date: string | null, extra: Partial<PlannerDoc> = {}): PlannerDoc => ({
  id, category_code, name: `TEST ${category_code}`, expiry_date, validity_kind: expiry_date ? 'EXPIRES' : 'NO_EXPIRY',
  revalidation_due: null, refresher_due: null, status: 'ACTIVE', ...extra,
});

describe('contractEnd', () => {
  test.each([
    ['2027-01-15', 6, '2027-07-14'],
    ['2027-01-31', 1, '2027-02-27'], // clamps to month end, then the day before
    ['2027-11-01', 3, '2028-01-31'],
    ['2028-02-29', 12, '2029-02-27'],
  ])('%s + %i months ends %s', (d, m, e) => expect(contractEnd(d, m)).toBe(e));
});

describe('planRenewals', () => {
  test('start-by = due − lead − buffer; no tasks for documents without expiry or for archived ones', () => {
    const t = planRenewals([
      doc('p', 'PASSPORT', '2027-06-30'),
      doc('y', 'YELLOW_FEVER', null, { validity_kind: 'LIFETIME' }),
      doc('i', 'INDOS', null),
      doc('old', 'MEDICAL', '2027-01-01', { status: 'ARCHIVED' }),
    ], { asOf: AS_OF });
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ documentId: 'p', due: '2027-06-30', leadDays: 45, startBy: '2027-05-02' });
    expect(t[0].slackDays).toBe(143);
  });

  test('revalidation and refresher dates are separate tasks', () => {
    const t = planRenewals([doc('c', 'COC', '2028-01-01', { revalidation_due: '2027-03-01', refresher_due: '2027-02-01' })], { asOf: AS_OF });
    expect(t.map((x) => x.kind).sort()).toEqual(['REFRESHER', 'REVALIDATION']);
  });

  test('a visa pulls the passport renewal earlier and both are on the critical path', () => {
    const t = planRenewals([doc('p', 'PASSPORT', '2027-08-01'), doc('v', 'VISA', '2027-03-01'), doc('m', 'MEDICAL', '2027-10-01')], { asOf: AS_OF });
    const p = t.find((x) => x.documentId === 'p')!;
    const v = t.find((x) => x.documentId === 'v')!;
    expect(v.dependsOn).toEqual([p.id]);
    expect(p.startBy <= '2027-01-16').toBe(true); // visa start-by 2027-01-16 − 45 days
    expect(p.critical && v.critical).toBe(true);
    expect(t.find((x) => x.documentId === 'm')!.critical).toBe(false);
  });

  test('late tasks have negative slack; tasks inside the contract are flagged', () => {
    const t = planRenewals([doc('m', 'MEDICAL', '2026-12-20'), doc('p', 'PASSPORT', '2027-05-01')], {
      asOf: AS_OF, joining: { date: '2027-01-10', contractMonths: 6 },
    });
    expect(t.find((x) => x.documentId === 'm')!.slackDays).toBeLessThan(0);
    expect(t.find((x) => x.documentId === 'p')!.duringContract).toBe(true);
  });

  test('user lead times override the defaults', () => {
    const [t] = planRenewals([doc('m', 'MEDICAL', '2027-06-01')], { asOf: AS_OF, leadDays: { MEDICAL: 3 }, bufferDays: 0 });
    expect(t.startBy).toBe('2027-05-29');
  });
});

describe('joiningReadiness', () => {
  const joining = { date: '2027-02-01', contractMonths: 6 }; // ends 2027-07-31
  test('ready, expiring during contract, expired by joining, missing', () => {
    const r = joiningReadiness([
      doc('p', 'PASSPORT', '2030-01-01'),
      doc('m', 'MEDICAL', '2027-05-01'),
      doc('c', 'CDC', '2027-01-15'),
      doc('i', 'INDOS', null),
    ], ['PASSPORT', 'MEDICAL', 'CDC', 'INDOS', 'BST'], joining);
    expect(Object.fromEntries(r.items.map((i) => [i.category, i.state]))).toEqual({
      PASSPORT: 'READY', MEDICAL: 'EXPIRES_DURING_CONTRACT', CDC: 'EXPIRED_BY_JOINING', INDOS: 'READY', BST: 'MISSING',
    });
    expect(r.score).toBe(40);
    expect(r.contractEnd).toBe('2027-07-31');
  });
  test('valid exactly to the last day of the contract is ready; the longest-lasting copy counts', () => {
    const r = joiningReadiness([doc('a', 'MEDICAL', '2027-03-01'), doc('b', 'MEDICAL', '2027-07-31')], ['MEDICAL'], joining);
    expect(r.items[0]).toMatchObject({ state: 'READY', document: { id: 'b' } });
  });
  test('revalidation earlier than expiry limits validity', () => {
    expect(validUntil(doc('c', 'COC', '2030-01-01', { revalidation_due: '2027-04-01' }))).toBe('2027-04-01');
  });
});

describe('reminderSchedule', () => {
  test('one reminder per offset still in the future, no document numbers', () => {
    const r = reminderSchedule([doc('m', 'MEDICAL', '2027-01-09', { name: 'Medical' })], [180, 30, 7, 0], AS_OF);
    expect(r.map((x) => x.date)).toEqual(['2026-12-10', '2027-01-02', '2027-01-09']);
    expect(r[2].body).toBe('Medical expires today (2027-01-09).');
  });
  test('lifetime documents get none; the list is capped for iOS', () => {
    expect(reminderSchedule([doc('y', 'YELLOW_FEVER', null, { validity_kind: 'LIFETIME' })], [30], AS_OF)).toEqual([]);
    const many = Array.from({ length: 30 }, (_, i) => doc(`d${i}`, 'COP', '2027-12-01'));
    expect(reminderSchedule(many, [180, 120, 90, 60, 30, 15, 7, 1, 0], AS_OF)).toHaveLength(MAX_SCHEDULED);
  });
});

describe('ics', () => {
  test('escapes text and folds long lines at 75 octets without breaking characters', () => {
    expect(escapeText('a,b;c\\d\ne')).toBe('a\\,b\;c\\\\d\\ne');
    const long = `SUMMARY:${'é'.repeat(60)}`;
    const folded = foldLine(long);
    for (const l of folded.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(folded.split('\r\n').map((l, i) => (i ? l.slice(1) : l)).join('')).toBe(long);
  });
  test('builds a valid calendar with two all-day events per task', () => {
    const tasks = planRenewals([doc('p', 'PASSPORT', '2027-06-30', { name: 'Passport, India' })], { asOf: AS_OF });
    const ics = renewalCalendar(tasks, new Date('2026-12-10T10:00:00Z'));
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain('DTSTART;VALUE=DATE:20270502');
    expect(ics).toContain('DTEND;VALUE=DATE:20270701');
    expect(ics).toContain('SUMMARY:Start renewal: Passport\\, India');
    expect(ics).toContain('DTSTAMP:20261210T100000Z');
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/\n/);
  });
});
