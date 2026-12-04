import { expiryAlerts, expiryStatus } from '../expiry';

const AS_OF = '2026-12-04';

test.each([
  [null, 'NO_EXPIRY', null],
  ['2026-12-03', 'EXPIRED', -1],
  ['2026-12-04', 'DUE_30', 0],
  ['2027-01-03', 'DUE_30', 30],
  ['2027-01-04', 'DUE_90', 31],
  ['2027-03-04', 'DUE_90', 90],
  ['2027-06-02', 'DUE_180', 180],
  ['2027-06-03', 'OK', 181],
])('expiry %s -> %s', (expiry, status, daysLeft) => {
  expect(expiryStatus(expiry, AS_OF)).toEqual({ status, daysLeft });
});

test('handles the leap day in 2028', () => {
  expect(expiryStatus('2028-03-01', '2028-02-28').daysLeft).toBe(2);
});

test('alerts skip valid documents and sort soonest first', () => {
  const alerts = expiryAlerts(
    [
      { id: 'a', expiry_date: '2027-02-01' },
      { id: 'b', expiry_date: '2026-11-01' },
      { id: 'c', expiry_date: '2030-01-01' },
      { id: 'd', expiry_date: null },
    ],
    AS_OF,
  );
  expect(alerts.map((a) => a.id)).toEqual(['b', 'a']);
});
