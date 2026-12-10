import { toDayNumber, type ISODate } from '@/src/domain/seatime/seaTimeEngine';

export type ExpiryStatus = 'EXPIRED' | 'DUE_30' | 'DUE_90' | 'DUE_180' | 'OK' | 'NO_EXPIRY';

export interface ExpiryInfo {
  status: ExpiryStatus;
  daysLeft: number | null;
}

/** Thresholds in days, in the order they are checked. */
export const EXPIRY_THRESHOLDS = { DUE_30: 30, DUE_90: 90, DUE_180: 180 } as const;

export function expiryStatus(expiry: ISODate | null | undefined, asOf: ISODate): ExpiryInfo {
  if (!expiry) return { status: 'NO_EXPIRY', daysLeft: null };
  const daysLeft = toDayNumber(expiry) - toDayNumber(asOf);
  if (daysLeft < 0) return { status: 'EXPIRED', daysLeft };
  if (daysLeft <= EXPIRY_THRESHOLDS.DUE_30) return { status: 'DUE_30', daysLeft };
  if (daysLeft <= EXPIRY_THRESHOLDS.DUE_90) return { status: 'DUE_90', daysLeft };
  if (daysLeft <= EXPIRY_THRESHOLDS.DUE_180) return { status: 'DUE_180', daysLeft };
  return { status: 'OK', daysLeft };
}

/** Documents that need attention, soonest first. */
export function expiryAlerts<T extends { expiry_date: string | null }>(docs: T[], asOf: ISODate): (T & ExpiryInfo)[] {
  return docs
    .map((d) => ({ ...d, ...expiryStatus(d.expiry_date, asOf) }))
    .filter((d) => d.status !== 'OK' && d.status !== 'NO_EXPIRY')
    .sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0));
}

export function todayIso(): ISODate {
  const d = new Date();
  // Local calendar date, not UTC: a seafarer in IST at 02:00 is already on the next day.
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
