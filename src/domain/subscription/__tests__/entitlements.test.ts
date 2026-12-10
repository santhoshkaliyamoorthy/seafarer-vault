import { ALWAYS_FREE, canUse, isPro, PRO_FEATURES, type EntitlementState } from '../entitlements';

const NOW = new Date('2026-12-10T12:00:00Z');
const lapsed: EntitlementState = { configured: true, proActive: false, expiresAt: '2026-11-01T00:00:00Z', lastVerifiedAt: '2026-12-10T11:00:00Z' };
const active: EntitlementState = { configured: true, proActive: true, expiresAt: '2027-01-10T00:00:00Z', lastVerifiedAt: '2026-12-09T00:00:00Z' };

test('a lapsed subscription never blocks access to, sharing, export, backup or deletion of existing documents', () => {
  for (const f of ['VIEW_DOCUMENTS', 'SHARE_DOCUMENT', 'BACKUP_RESTORE', 'DELETE_ALL'] as const) expect(canUse(f, lapsed, NOW)).toBe(true);
});

test('free and pro lists do not overlap', () => {
  expect(PRO_FEATURES.some((f) => ALWAYS_FREE.includes(f))).toBe(false);
});

test('pro features need an active, recently verified, unexpired entitlement', () => {
  expect(canUse('OCR_SCAN', lapsed, NOW)).toBe(false);
  expect(canUse('OCR_SCAN', active, NOW)).toBe(true);
  expect(isPro({ ...active, expiresAt: '2026-12-10T11:59:59Z' }, NOW)).toBe(false);
  expect(isPro({ ...active, lastVerifiedAt: '2026-12-02T00:00:00Z' }, NOW)).toBe(false); // offline too long
  expect(isPro({ ...active, lastVerifiedAt: '2026-12-04T00:00:00Z' }, NOW)).toBe(true);
  expect(isPro({ ...active, lastVerifiedAt: null }, NOW)).toBe(false);
});

test('builds without store keys gate nothing', () => {
  expect(canUse('JOINING_PACK', { configured: false, proActive: false, expiresAt: null, lastVerifiedAt: null }, NOW)).toBe(true);
});
