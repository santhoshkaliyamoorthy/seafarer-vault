/**
 * Dashboard summary: pure function over already-loaded data.
 */
import { expiryStatus, type ExpiryInfo } from './expiry';
import { calculateStcwDuration, type StcwDuration } from './seatime/seaTimeEngine';

export interface DashDocument {
  id: string;
  name: string;
  category_code: string;
  expiry_date: string | null;
  validity_kind: string;
}

export interface DashService {
  id: string;
  vessel_name: string;
  rank: string;
  sign_on: string;
  sign_off: string | null;
  expected_sign_off: string | null;
  is_dgs_verified: 0 | 1;
}

export interface DashboardSummary {
  total: StcwDuration;
  verified: StcwDuration;
  unverified: StcwDuration;
  overdue: (DashDocument & ExpiryInfo)[];
  expiringSoon: (DashDocument & ExpiryInfo)[];
  nextMedical: (DashDocument & ExpiryInfo) | null;
  activeContract: DashService | null;
  documentCount: number;
}

const periods = (rows: DashService[], asOf: string) =>
  rows.filter((r) => r.sign_on <= asOf).map((r) => ({ start: r.sign_on, end: r.sign_off && r.sign_off < asOf ? r.sign_off : asOf }));

export function summarise(docs: DashDocument[], service: DashService[], asOf: string, soonDays = 90): DashboardSummary {
  const withStatus = docs.map((d) => ({ ...d, ...expiryStatus(d.validity_kind === 'EXPIRES' ? d.expiry_date : null, asOf) }));
  const overdue = withStatus.filter((d) => d.status === 'EXPIRED').sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0));
  const expiringSoon = withStatus
    .filter((d) => d.daysLeft !== null && d.daysLeft >= 0 && d.daysLeft <= soonDays)
    .sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0));
  const medicals = withStatus.filter((d) => d.category_code === 'MEDICAL' && d.daysLeft !== null).sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0));
  const active = service.find((s) => s.sign_on <= asOf && (s.sign_off === null || s.sign_off >= asOf)) ?? null;

  return {
    // Ongoing contracts count up to today; future-dated contracts are not counted.
    total: calculateStcwDuration(periods(service, asOf)),
    verified: calculateStcwDuration(periods(service.filter((s) => s.is_dgs_verified === 1), asOf)),
    unverified: calculateStcwDuration(periods(service.filter((s) => s.is_dgs_verified === 0), asOf)),
    overdue,
    expiringSoon,
    nextMedical: medicals.find((m) => (m.daysLeft ?? -1) >= 0) ?? medicals[medicals.length - 1] ?? null,
    activeContract: active,
    documentCount: docs.length,
  };
}
