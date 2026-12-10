/**
 * Auditable sea-service analysis: data-quality issues, a per-contract
 * breakdown, totals by rank and vessel type, and an estimated eligibility date.
 * Pure functions; no I/O.
 */
import type { CountingConvention } from './conventions';
import {
  calculateStcwDuration,
  fromDayNumber,
  periodBreakdown,
  toDayNumber,
  type EligibilityResult,
  type ISODate,
  type Period,
  type SeaServiceLog,
  type StcwDuration,
} from './seaTimeEngine';

export interface ServiceRecordInput {
  id: string;
  vesselKey: string; // vessel id or IMO, for duplicate detection
  vesselName: string;
  vesselType: string;
  rank: string;
  signOn: ISODate;
  signOff: ISODate | null;
  expectedSignOff: ISODate | null;
  isDgsVerified: boolean;
}

export type IssueKind = 'DUPLICATE' | 'OVERLAP' | 'FUTURE_SIGN_ON' | 'ONGOING' | 'PAST_EXPECTED_SIGN_OFF' | 'END_BEFORE_START';

export interface ServiceIssue {
  kind: IssueKind;
  recordIds: string[];
  message: string;
}

export interface ContractBreakdown {
  id: string;
  countedFrom: ISODate;
  countedTo: ISODate;
  calendarDays: number;
  wholeMonths: number;
  residualDays: number;
  ongoing: boolean;
}

export interface ServiceAnalysis {
  asOf: ISODate;
  convention: CountingConvention;
  total: StcwDuration;
  /** Years, months and days from the convention's month count. */
  ymd: { years: number; months: number; days: number };
  verified: StcwDuration;
  unverified: StcwDuration;
  byRank: Record<string, StcwDuration>;
  byVesselType: Record<string, StcwDuration>;
  contracts: ContractBreakdown[];
  issues: ServiceIssue[];
}

/** The period a record contributes as of a date, or null if none (future or invalid). */
export function countedPeriod(r: Pick<ServiceRecordInput, 'signOn' | 'signOff'>, asOf: ISODate, inclusiveEnd = true): Period | null {
  if (r.signOn > asOf) return null;
  let end = r.signOff === null || r.signOff > asOf ? asOf : r.signOff;
  if (end < r.signOn) return null;
  if (!inclusiveEnd) {
    if (end === r.signOn) return null;
    end = fromDayNumber(toDayNumber(end) - 1);
  }
  return { start: r.signOn, end };
}

function group<T>(items: T[], key: (t: T) => string): Record<string, T[]> {
  const out: Record<string, T[]> = {};
  for (const i of items) (out[key(i)] ??= []).push(i);
  return out;
}

export function findIssues(records: ServiceRecordInput[], asOf: ISODate): ServiceIssue[] {
  const issues: ServiceIssue[] = [];
  const seen = new Map<string, string>();
  for (const r of records) {
    const k = `${r.vesselKey}|${r.rank}|${r.signOn}`;
    if (seen.has(k)) issues.push({ kind: 'DUPLICATE', recordIds: [seen.get(k)!, r.id], message: `Two entries for ${r.vesselName} signing on ${r.signOn}. Only one is counted.` });
    else seen.set(k, r.id);
    if (r.signOff && r.signOff < r.signOn) issues.push({ kind: 'END_BEFORE_START', recordIds: [r.id], message: `${r.vesselName}: sign-off is before sign-on. This contract is not counted.` });
    if (r.signOn > asOf) issues.push({ kind: 'FUTURE_SIGN_ON', recordIds: [r.id], message: `${r.vesselName}: sign-on ${r.signOn} is in the future. Not counted yet.` });
    if (r.signOff === null && r.signOn <= asOf) {
      if (r.expectedSignOff && r.expectedSignOff < asOf) {
        issues.push({ kind: 'PAST_EXPECTED_SIGN_OFF', recordIds: [r.id], message: `${r.vesselName}: expected sign-off ${r.expectedSignOff} has passed. Add the actual sign-off date.` });
      } else {
        issues.push({ kind: 'ONGOING', recordIds: [r.id], message: `${r.vesselName}: ongoing, counted up to today.` });
      }
    }
  }
  const valid = records
    .map((r) => ({ r, p: countedPeriod(r, asOf) }))
    .filter((x): x is { r: ServiceRecordInput; p: Period } => x.p !== null)
    .sort((a, b) => (a.p.start < b.p.start ? -1 : 1));
  for (let i = 0; i < valid.length; i++) {
    for (let j = i + 1; j < valid.length && valid[j].p.start <= valid[i].p.end; j++) {
      const a = valid[i].r;
      const b = valid[j].r;
      if (a.vesselKey === b.vesselKey && a.rank === b.rank && a.signOn === b.signOn) continue; // already a duplicate
      issues.push({
        kind: 'OVERLAP',
        recordIds: [a.id, b.id],
        message: `${a.vesselName} and ${b.vesselName} overlap from ${valid[j].p.start}. Overlapping days are counted once.`,
      });
    }
  }
  return issues;
}

export function analyseService(records: ServiceRecordInput[], asOf: ISODate, convention: CountingConvention): ServiceAnalysis {
  const inc = convention.inclusiveEndDate;
  const withP = records.map((r) => ({ r, p: countedPeriod(r, asOf, inc) })).filter((x): x is { r: ServiceRecordInput; p: Period } => x.p !== null);
  const dur = (xs: typeof withP) => calculateStcwDuration(xs.map((x) => x.p));
  const total = dur(withP);
  const months = convention.monthMethod === 'CALENDAR' ? total.calendar : total.flat30;

  const contracts: ContractBreakdown[] = withP.map(({ r, p }) => {
    const b = periodBreakdown(p);
    const flat = convention.monthMethod === 'FLAT_30';
    return {
      id: r.id,
      countedFrom: p.start,
      countedTo: p.end,
      calendarDays: b.totalDays,
      // Per contract, before leftover days are pooled across contracts.
      wholeMonths: flat ? Math.floor(b.totalDays / 30) : b.wholeMonths,
      residualDays: flat ? b.totalDays % 30 : b.residualDays,
      ongoing: r.signOff === null || r.signOff > asOf,
    };
  });

  return {
    asOf,
    convention,
    total,
    ymd: { years: Math.floor(months.months / 12), months: months.months % 12, days: months.days },
    verified: dur(withP.filter((x) => x.r.isDgsVerified)),
    unverified: dur(withP.filter((x) => !x.r.isDgsVerified)),
    byRank: Object.fromEntries(Object.entries(group(withP, (x) => x.r.rank)).map(([k, v]) => [k, dur(v)])),
    byVesselType: Object.fromEntries(Object.entries(group(withP, (x) => x.r.vesselType)).map(([k, v]) => [k, dur(v)])),
    contracts,
    issues: findIssues(records, asOf),
  };
}

/**
 * Earliest date on which `check` passes, assuming ongoing contracts continue
 * (up to their expected sign-off, or `horizon`) and any `planned` contracts
 * happen. Returns null if not reached by the horizon. Valid for checks whose
 * result can only improve as service accumulates (CoC sea-time rules); not
 * for rolling-window rules.
 */
export function estimateEligibilityDate(
  logs: SeaServiceLog[],
  ongoing: { id: string; expectedSignOff: ISODate | null }[],
  planned: SeaServiceLog[],
  asOf: ISODate,
  horizon: ISODate,
  check: (logs: SeaServiceLog[], asOf: ISODate) => EligibilityResult,
): ISODate | null {
  const at = (day: ISODate) => {
    const projected = logs.map((l) => {
      const o = ongoing.find((x) => x.id === l.id);
      if (!o) return l;
      const cap = o.expectedSignOff && o.expectedSignOff < day ? o.expectedSignOff : day;
      return { ...l, signOff: cap < l.signOn ? l.signOn : cap };
    });
    const future = planned
      .filter((p) => p.signOn <= day)
      .map((p) => ({ ...p, signOff: p.signOff < day ? p.signOff : day }));
    return check([...projected, ...future], day).eligible;
  };
  if (at(asOf)) return asOf;
  let lo = toDayNumber(asOf);
  let hi = toDayNumber(horizon);
  if (!at(fromDayNumber(hi))) return null;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (at(fromDayNumber(mid))) hi = mid;
    else lo = mid;
  }
  return fromDayNumber(hi);
}
