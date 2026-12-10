import { summarise, type DashDocument, type DashService } from '../dashboard';

const AS_OF = '2026-12-10';
const d = (id: string, category: string, expiry: string | null, kind = 'EXPIRES'): DashDocument => ({ id, name: id, category_code: category, expiry_date: expiry, validity_kind: kind });
const s = (id: string, on: string, off: string | null, verified: 0 | 1 = 1): DashService => ({ id, vessel_name: id, rank: 'SECOND_OFFICER', sign_on: on, sign_off: off, expected_sign_off: null, is_dgs_verified: verified });

test('splits verified and unverified service and counts ongoing contracts to today', () => {
  const r = summarise([], [s('a', '2025-01-01', '2025-06-30', 1), s('b', '2026-09-10', null, 0)], AS_OF);
  expect(r.verified.calendar).toMatchObject({ months: 6, days: 0 });
  expect(r.unverified.calendar).toMatchObject({ months: 3, days: 1 });
  expect(r.total.totalDays).toBe(r.verified.totalDays + r.unverified.totalDays);
  expect(r.activeContract?.id).toBe('b');
});

test('a future contract is not counted and is not active', () => {
  const r = summarise([], [s('f', '2027-01-01', '2027-06-30')], AS_OF);
  expect(r.total.totalDays).toBe(0);
  expect(r.activeContract).toBeNull();
});

test('overdue, expiring and lifetime documents', () => {
  const r = summarise(
    [d('visa', 'VISA', '2026-12-01'), d('med', 'MEDICAL', '2026-12-30'), d('pp', 'PASSPORT', '2027-02-01'), d('yf', 'YELLOW_FEVER', null, 'LIFETIME'), d('coc', 'COC', '2029-01-01')],
    [],
    AS_OF,
  );
  expect(r.overdue.map((x) => x.id)).toEqual(['visa']);
  expect(r.expiringSoon.map((x) => x.id)).toEqual(['med', 'pp']);
  expect(r.nextMedical?.id).toBe('med');
});

test('a stray expiry date on a lifetime document is ignored', () => {
  const r = summarise([d('yf', 'YELLOW_FEVER', '2020-01-01', 'LIFETIME')], [], AS_OF);
  expect(r.overdue).toHaveLength(0);
});
