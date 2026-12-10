/**
 * Sea-time engine: pure functions, no I/O, no React, no SQLite.
 * Dates are ISO calendar dates ('YYYY-MM-DD'), handled as UTC day numbers so
 * device time zones and DST never shift a sign-on or sign-off day.
 * All rule values come from rules.config.ts.
 */
import { RULES, RulesConfig, DurationMethod, Rank } from './rules.config';

export type ISODate = string;

export type VesselType =
  | 'OIL_TANKER'
  | 'CHEMICAL_TANKER'
  | 'OIL_CHEM_TANKER'
  | 'GAS_TANKER'
  | 'BULK_CARRIER'
  | 'CONTAINER'
  | 'GENERAL_CARGO'
  | 'OTHER';

export type TankerFamily = 'OIL' | 'CHEMICAL' | 'GAS';

export type CocGrade =
  | 'SECOND_MATE_FG'
  | 'CHIEF_MATE_FG'
  | 'MASTER_FG'
  | 'MEO_CLASS_IV'
  | 'MEO_CLASS_II'
  | 'MEO_CLASS_I'
  | 'ETO_COC'
  /** Ratings: certificates of proficiency, stored as CoC-like grades for pathway checks. */
  | 'NWR'
  | 'AB_DECK'
  | 'ERWR'
  | 'AB_ENGINE';

export const COC_GRADE_CODES: readonly CocGrade[] = [
  'SECOND_MATE_FG', 'CHIEF_MATE_FG', 'MASTER_FG', 'MEO_CLASS_IV', 'MEO_CLASS_II', 'MEO_CLASS_I', 'ETO_COC', 'NWR', 'AB_DECK', 'ERWR', 'AB_ENGINE',
];

export type DceType = 'BASIC_OIL_CHEM' | 'BASIC_GAS' | 'ADVANCED_OIL' | 'ADVANCED_CHEMICAL' | 'ADVANCED_GAS';

/** Mirrors a row of sea_service_logs. */
export interface SeaServiceLog {
  id: string;
  signOn: ISODate;
  signOff: ISODate;
  rank: Rank;
  vesselName?: string;
  vesselType: VesselType;
  grossTonnage: number;
  /** Main engine power in kW, when known. Engine pathways need it. */
  enginePowerKw?: number;
  isDgsVerified: boolean;
  /** For OIL_CHEM_TANKER: cargo families named on the company cargo certificate. */
  cargoFamiliesCertified?: TankerFamily[];
  /** For supernumerary tanker training, from the training record book. */
  loadingOps?: number;
  dischargeOps?: number;
}

/** The parts of seafarer_profile / documents the engine needs. */
export interface SeafarerQualifications {
  cocs: { grade: CocGrade; issueDate: ISODate }[];
  dces?: { type: DceType; issueDate: ISODate; expiryDate?: ISODate }[];
  courses?: { code: string; completedOn: ISODate }[];
}

export interface Period {
  start: ISODate;
  end: ISODate;
}

export interface DurationBreakdown {
  months: number;
  days: number;
  /** months + days / 30, for threshold comparisons. */
  decimalMonths: number;
}

export interface StcwDuration {
  totalDays: number;
  calendar: DurationBreakdown;
  flat30: DurationBreakdown;
  /** Periods after overlaps were merged, sorted. */
  mergedPeriods: Period[];
  /** Days that appeared in more than one input period and were counted once. */
  overlapDays: number;
}

export interface RuleCheck {
  id: string;
  label: string;
  required: number;
  actual: number;
  unit: 'months' | 'operations' | 'boolean';
  met: boolean;
  source: string;
}

export interface EligibilityResult {
  eligible: boolean;
  method: DurationMethod;
  checks: RuleCheck[];
  warnings: string[];
}

// ---------------------------------------------------------------------------
// Date helpers (UTC day numbers)
// ---------------------------------------------------------------------------

const MS_PER_DAY = 86_400_000;

export function toDayNumber(iso: ISODate): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) throw new Error(`Invalid ISO date: ${iso}`);
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = Date.UTC(y, mo - 1, d);
  const check = new Date(t);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) {
    throw new Error(`Invalid calendar date: ${iso}`);
  }
  return Math.round(t / MS_PER_DAY);
}

export function fromDayNumber(n: number): ISODate {
  return new Date(n * MS_PER_DAY).toISOString().slice(0, 10);
}

function ymd(n: number): { y: number; m: number; d: number } {
  const dt = new Date(n * MS_PER_DAY);
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth(), d: dt.getUTCDate() };
}

function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
}

/**
 * Last day of the k-th whole calendar month that starts on `startDay`.
 * 03 Jan -> k=1 ends 02 Feb. 31 Jan -> k=1 ends 28/29 Feb (no 30/31 Feb exists).
 * 01 Mar -> k=1 ends 31 Mar.
 */
function endOfKthMonth(startDay: number, k: number): number {
  const { y, m, d } = ymd(startDay);
  if (d === 1) {
    // Ends on the last day of month (m + k - 1).
    return Math.round(Date.UTC(y, m + k, 0) / MS_PER_DAY);
  }
  const ty = y + Math.floor((m + k) / 12);
  const tm = (((m + k) % 12) + 12) % 12;
  const endDate = Math.min(d - 1, daysInMonth(ty, tm));
  return Math.round(Date.UTC(ty, tm, endDate) / MS_PER_DAY);
}

/** Subtract calendar months from a date, clamping to month end. */
export function subtractMonths(iso: ISODate, months: number): ISODate {
  const { y, m, d } = ymd(toDayNumber(iso));
  const ty = y + Math.floor((m - months) / 12);
  const tm = (((m - months) % 12) + 12) % 12;
  return fromDayNumber(Math.round(Date.UTC(ty, tm, Math.min(d, daysInMonth(ty, tm))) / MS_PER_DAY));
}

// ---------------------------------------------------------------------------
// Period handling
// ---------------------------------------------------------------------------

/** Merge overlapping or touching inclusive periods so no day is counted twice. */
export function mergePeriods(periods: Period[]): { merged: Period[]; overlapDays: number } {
  const ranges = periods
    .map((p) => {
      const s = toDayNumber(p.start);
      const e = toDayNumber(p.end);
      if (e < s) throw new Error(`Sign-off ${p.end} is before sign-on ${p.start}`);
      return [s, e] as [number, number];
    })
    .sort((a, b) => a[0] - b[0]);

  const rawDays = ranges.reduce((sum, [s, e]) => sum + (e - s + 1), 0);
  const out: [number, number][] = [];
  for (const r of ranges) {
    const last = out[out.length - 1];
    // Only true overlaps merge. Back-to-back contracts (sign-off one day, sign-on
    // the next) stay separate, because STCW counts whole months per contract.
    if (last && r[0] <= last[1]) {
      last[1] = Math.max(last[1], r[1]);
      continue;
    }
    out.push([r[0], r[1]]);
  }
  const mergedDays = out.reduce((sum, [s, e]) => sum + (e - s + 1), 0);
  return {
    merged: out.map(([s, e]) => ({ start: fromDayNumber(s), end: fromDayNumber(e) })),
    overlapDays: rawDays - mergedDays,
  };
}

/** Clip a period to [from, to]; returns null if nothing is left. */
function clip(p: Period, from?: ISODate, to?: ISODate): Period | null {
  let s = toDayNumber(p.start);
  let e = toDayNumber(p.end);
  if (from) s = Math.max(s, toDayNumber(from));
  if (to) e = Math.min(e, toDayNumber(to));
  return e < s ? null : { start: fromDayNumber(s), end: fromDayNumber(e) };
}

// ---------------------------------------------------------------------------
// STCW duration
// ---------------------------------------------------------------------------

function breakdown(months: number, days: number, per: number): DurationBreakdown {
  return { months, days, decimalMonths: months + days / per };
}

/**
 * Sea time for a set of contracts, by both methods.
 *  CALENDAR: whole calendar months per (merged) period, then all leftover days
 *            are pooled and converted at 30 days = 1 month (STCW Reg. I/1).
 *  FLAT_30:  total days / 30.
 * Overlapping periods are merged first, so a day is never counted twice.
 */
export function calculateStcwDuration(periods: Period[], rules: RulesConfig = RULES): StcwDuration {
  const per = rules.duration.daysPerResidualMonth;
  const { merged, overlapDays } = mergePeriods(periods);

  let totalDays = 0;
  let wholeMonths = 0;
  let residualDays = 0;

  for (const p of merged) {
    const s = toDayNumber(p.start);
    const e = toDayNumber(p.end);
    totalDays += e - s + 1;

    let k = 0;
    while (endOfKthMonth(s, k + 1) <= e) k++;
    wholeMonths += k;
    const lastFullEnd = k === 0 ? s - 1 : endOfKthMonth(s, k);
    residualDays += e - lastFullEnd;
  }

  const calMonths = wholeMonths + Math.floor(residualDays / per);
  const calDays = residualDays % per;

  return {
    totalDays,
    calendar: breakdown(calMonths, calDays, per),
    flat30: breakdown(Math.floor(totalDays / per), totalDays % per, per),
    mergedPeriods: merged,
    overlapDays,
  };
}

/** Whole calendar months and leftover days of one period, before leftover days are pooled. */
export function periodBreakdown(p: Period): { wholeMonths: number; residualDays: number; totalDays: number } {
  const s = toDayNumber(p.start);
  const e = toDayNumber(p.end);
  if (e < s) throw new Error(`Sign-off ${p.end} is before sign-on ${p.start}`);
  let k = 0;
  while (endOfKthMonth(s, k + 1) <= e) k++;
  const lastFullEnd = k === 0 ? s - 1 : endOfKthMonth(s, k);
  return { wholeMonths: k, residualDays: e - lastFullEnd, totalDays: e - s + 1 };
}

export function monthsOf(periods: Period[], method: DurationMethod, rules: RulesConfig): number {
  if (periods.length === 0) return 0;
  const d = calculateStcwDuration(periods, rules);
  return method === 'CALENDAR' ? d.calendar.decimalMonths : d.flat30.decimalMonths;
}

// ---------------------------------------------------------------------------
// Shared eligibility plumbing
// ---------------------------------------------------------------------------

export interface EligibilityOptions {
  method?: DurationMethod;
  rules?: RulesConfig;
  /** Evaluation date; defaults to today (UTC). */
  asOf?: ISODate;
}

function todayIso(): ISODate {
  return new Date().toISOString().slice(0, 10);
}

export function cocDate(q: SeafarerQualifications, grade: CocGrade): ISODate | undefined {
  return q.cocs
    .filter((c) => c.grade === grade)
    .map((c) => c.issueDate)
    .sort()[0];
}

function hasCourse(q: SeafarerQualifications, codes: readonly string[], asOf: ISODate, since?: ISODate): boolean {
  return (q.courses ?? []).some(
    (c) => codes.includes(c.code) && c.completedOn <= asOf && (!since || c.completedOn >= since),
  );
}

/** Applies the DGS-verified filter and collects a warning for unverified logs. */
export function verifiedFilter(logs: SeaServiceLog[], rules: RulesConfig, warnings: string[]): SeaServiceLog[] {
  const unverified = logs.filter((l) => !l.isDgsVerified);
  if (unverified.length === 0) return logs;
  if (rules.verification.countOnlyDgsVerified) {
    warnings.push(`${unverified.length} contract(s) not verified on DG Shipping e-Governance were excluded.`);
    return logs.filter((l) => l.isDgsVerified);
  }
  warnings.push(
    `${unverified.length} contract(s) are not yet verified on DG Shipping e-Governance; the MMD may not accept them until they are.`,
  );
  return logs;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function check(id: string, label: string, required: number, actual: number, source: string, unit: RuleCheck['unit'] = 'months'): RuleCheck {
  return { id, label, required, actual: round2(actual), unit, met: actual + 1e-9 >= required, source };
}

function boolCheck(id: string, label: string, ok: boolean, source: string): RuleCheck {
  return { id, label, required: 1, actual: ok ? 1 : 0, unit: 'boolean', met: ok, source };
}

function result(method: DurationMethod, checks: RuleCheck[], warnings: string[]): EligibilityResult {
  return { eligible: checks.every((c) => c.met), method, checks, warnings };
}

export function periodsOf(logs: SeaServiceLog[], from?: ISODate, to?: ISODate): Period[] {
  return logs.map((l) => clip({ start: l.signOn, end: l.signOff }, from, to)).filter((p): p is Period => p !== null);
}

// ---------------------------------------------------------------------------
// Chief Mate (FG), ships >= 3000 GT
// ---------------------------------------------------------------------------

export function checkChiefMateFgEligibility(
  q: SeafarerQualifications,
  logs: SeaServiceLog[],
  opts: EligibilityOptions = {},
): EligibilityResult {
  const rules = opts.rules ?? RULES;
  const method = opts.method ?? rules.duration.defaultMethod;
  const asOf = opts.asOf ?? todayIso();
  const r = rules.chiefMateFG;
  const src = 'MS (STCW) Rules 2014, Rule 21(2)';
  const warnings: string[] = [];

  const coc = cocDate(q, r.requiredCoc);
  const checks: RuleCheck[] = [boolCheck('coc', 'Holds Second Mate (FG) CoC', !!coc, `${src}(a)`)];

  const qualifying = verifiedFilter(logs, rules, warnings).filter(
    (l) => r.qualifyingRanks.includes(l.rank) && l.grossTonnage >= r.minQualifyingGT,
  );
  const from = coc;
  const total = monthsOf(periodsOf(qualifying, from, asOf), method, rules);
  const large = monthsOf(periodsOf(qualifying.filter((l) => l.grossTonnage >= r.largeShipGT), from, asOf), method, rules);

  checks.push(check('total', `Watchkeeping service on ships >= ${r.minQualifyingGT} GT`, r.totalMonths, total, `${src}(b)`));
  checks.push(check('large', `of which on ships >= ${r.largeShipGT} GT`, r.largeShipMonths, large, `${src}(b)`));
  if (!coc) warnings.push('Service counts only from the Second Mate (FG) CoC issue date; add the CoC to see progress.');

  return result(method, checks, warnings);
}

// ---------------------------------------------------------------------------
// Master (FG), ships >= 3000 GT
// ---------------------------------------------------------------------------

export interface MasterFgResult extends EligibilityResult {
  /** 36 minus the Chief Officer reduction. */
  requiredTotalMonths: number;
  reductionMonths: number;
}

export function checkMasterFgEligibility(
  q: SeafarerQualifications,
  logs: SeaServiceLog[],
  opts: EligibilityOptions = {},
): MasterFgResult {
  const rules = opts.rules ?? RULES;
  const method = opts.method ?? rules.duration.defaultMethod;
  const asOf = opts.asOf ?? todayIso();
  const r = rules.masterFG;
  const red = r.chiefOfficerReduction;
  const src = 'MS (STCW) Rules 2014, Rule 22(2)';
  const warnings: string[] = [];

  const cmCoc = cocDate(q, r.requiredCoc);
  const smCoc = cocDate(q, r.serviceCountsFromCoc);
  const checks: RuleCheck[] = [boolCheck('coc', 'Holds Chief Mate (FG) CoC', !!cmCoc, `${src}(a)`)];

  const qualifying = verifiedFilter(logs, rules, warnings).filter(
    (l) => r.qualifyingRanks.includes(l.rank) && l.grossTonnage >= r.minQualifyingGT,
  );
  const large = qualifying.filter((l) => l.grossTonnage >= r.largeShipGT);

  // Chief Officer reduction: 12 months as C/O on >= 3000 GT cuts 36 to 30, or pro rata.
  const coLogs = qualifying.filter((l) => l.rank === 'CHIEF_OFFICER' && l.grossTonnage >= red.minGT);
  const coFrom = red.requireChiefMateCocHeld ? cmCoc : smCoc;
  const coMonths = red.requireChiefMateCocHeld && !cmCoc ? 0 : monthsOf(periodsOf(coLogs, coFrom, asOf), method, rules);
  const reductionMonths = red.proRata
    ? Math.min(red.maxReductionMonths, (coMonths / red.chiefOfficerMonthsForFullReduction) * red.maxReductionMonths)
    : coMonths + 1e-9 >= red.chiefOfficerMonthsForFullReduction
      ? red.maxReductionMonths
      : 0;
  const requiredTotal = r.totalMonths - reductionMonths;

  const total = monthsOf(periodsOf(qualifying, smCoc, asOf), method, rules);
  const totalLarge = monthsOf(periodsOf(large, smCoc, asOf), method, rules);
  const postCm = cmCoc ? monthsOf(periodsOf(qualifying, cmCoc, asOf), method, rules) : 0;
  const postCmLarge = cmCoc ? monthsOf(periodsOf(large, cmCoc, asOf), method, rules) : 0;

  checks.push(
    check(
      'total',
      `OICNW service on ships >= ${r.minQualifyingGT} GT (36 less ${round2(reductionMonths)} C/O reduction)`,
      round2(requiredTotal),
      total,
      `${src}(b)`,
    ),
  );
  checks.push(check('large', `of which on ships >= ${r.largeShipGT} GT`, r.largeShipMonths, totalLarge, `${src}(b)`));
  checks.push(check('postCm', 'Service after Chief Mate (FG) CoC', r.postChiefMateCocMonths, postCm, `${src}(c)`));
  checks.push(
    check('postCmLarge', `of which on ships >= ${r.largeShipGT} GT`, r.postChiefMateCocLargeShipMonths, postCmLarge, `${src}(c)`),
  );
  if (!smCoc) warnings.push('Second Mate (FG) CoC date missing; total service is counted from the first contract.');

  return { ...result(method, checks, warnings), requiredTotalMonths: round2(requiredTotal), reductionMonths: round2(reductionMonths) };
}

// ---------------------------------------------------------------------------
// Tanker DCE (advanced) and revalidation
// ---------------------------------------------------------------------------

const VESSEL_FAMILIES: Record<VesselType, TankerFamily[]> = {
  OIL_TANKER: ['OIL'],
  CHEMICAL_TANKER: ['CHEMICAL'],
  OIL_CHEM_TANKER: ['OIL', 'CHEMICAL'],
  GAS_TANKER: ['GAS'],
  BULK_CARRIER: [],
  CONTAINER: [],
  GENERAL_CARGO: [],
  OTHER: [],
};

/** Whether a contract counts as service on a tanker of this family. */
export function logCountsForTanker(log: SeaServiceLog, family: TankerFamily, rules: RulesConfig = RULES): boolean {
  if (!VESSEL_FAMILIES[log.vesselType].includes(family)) return false;
  if (log.vesselType === 'OIL_CHEM_TANKER' && rules.tankerDce.requireCargoCertificateForOilChem) {
    return (log.cargoFamiliesCertified ?? []).includes(family);
  }
  return true;
}

const BASIC_FOR: Record<TankerFamily, DceType> = { OIL: 'BASIC_OIL_CHEM', CHEMICAL: 'BASIC_OIL_CHEM', GAS: 'BASIC_GAS' };

export interface TankerDceResult extends EligibilityResult {
  route: 'SEA_SERVICE' | 'ONBOARD_TRAINING' | null;
}

export function checkTankerDceEligibility(
  family: TankerFamily,
  q: SeafarerQualifications,
  logs: SeaServiceLog[],
  opts: EligibilityOptions = {},
): TankerDceResult {
  const rules = opts.rules ?? RULES;
  const method = opts.method ?? rules.duration.defaultMethod;
  const asOf = opts.asOf ?? todayIso();
  const t = rules.tankerDce;
  const ruleNo = { OIL: 52, CHEMICAL: 53, GAS: 54 }[family];
  const src = `MS (STCW) Rules 2014, Rule ${ruleNo}(4)`;
  const warnings: string[] = [];

  const basic = (q.dces ?? []).some(
    (d) => d.type === BASIC_FOR[family] && d.issueDate <= asOf && (!d.expiryDate || d.expiryDate >= asOf),
  );
  const checks: RuleCheck[] = [boolCheck('basic', `Holds valid basic ${family === 'GAS' ? 'gas' : 'oil & chemical'} tanker DCE`, basic, `${src}(a)`)];

  checks.push(boolCheck('course', `Approved advanced ${family.toLowerCase()} tanker course`, hasCourse(q, t.advancedCourseCodes[family], asOf), `${src}(c)`));
  const extra = t.extraCourseCodes[family];
  if (extra.length > 0) {
    checks.push(boolCheck('extraCourse', 'Full-mission liquid cargo handling simulator course', hasCourse(q, extra, asOf), `${src}(c)`));
  }
  if (t.requireAdvancedFireFighting) {
    checks.push(boolCheck('aff', 'Advanced Fire Fighting', hasCourse(q, ['AFF'], asOf), 'Config switch (unverified rule)'));
  }

  const usable = verifiedFilter(logs, rules, warnings);
  const onType = usable.filter((l) => logCountsForTanker(l, family, rules));
  const skippedOilChem = usable.filter(
    (l) => l.vesselType === 'OIL_CHEM_TANKER' && VESSEL_FAMILIES[l.vesselType].includes(family) && !logCountsForTanker(l, family, rules),
  );
  if (skippedOilChem.length > 0) {
    warnings.push(`${skippedOilChem.length} oil/chemical tanker contract(s) skipped: no cargo certificate listing ${family.toLowerCase()} cargo.`);
  }

  // Route A: 3 months sea service on this tanker type within the last 60 months.
  const windowStart = fromDayNumber(toDayNumber(subtractMonths(asOf, t.windowMonths)) + 1);
  const serving = onType.filter((l) => l.rank !== 'SUPERNUMERARY_TRAINEE');
  const serviceMonths = monthsOf(periodsOf(serving, windowStart, asOf), method, rules);
  const routeA = check('service', `Service on ${family.toLowerCase()} tankers in last ${t.windowMonths} months`, t.serviceMonths, serviceMonths, `${src}(b)(i)`);

  // Route B: 1 month supernumerary onboard training with >= 3 loading + 3 discharge ops.
  const trainee = onType.filter((l) => l.rank === 'SUPERNUMERARY_TRAINEE');
  const traineeMonths = monthsOf(periodsOf(trainee, undefined, asOf), method, rules);
  const loads = trainee.reduce((s, l) => s + (l.loadingOps ?? 0), 0);
  const discharges = trainee.reduce((s, l) => s + (l.dischargeOps ?? 0), 0);
  const routeB = [
    check('traineeTime', 'Supernumerary onboard training', t.traineeMonths, traineeMonths, `${src}(b)(ii)`),
    check('traineeLoads', 'Loading operations (training record book)', t.traineeMinLoadingOps, loads, `${src}(b)(ii)`, 'operations'),
    check('traineeDischarges', 'Discharge operations (training record book)', t.traineeMinDischargeOps, discharges, `${src}(b)(ii)`, 'operations'),
  ];

  const routeBMet = routeB.every((c) => c.met);
  let route: TankerDceResult['route'] = null;
  if (routeA.met) {
    checks.push(routeA);
    route = 'SEA_SERVICE';
  } else if (routeBMet) {
    checks.push(...routeB);
    route = 'ONBOARD_TRAINING';
  } else {
    // Neither route met: report the sea-service route plus training progress as one
    // combined check, so `eligible` is false but the UI can show both.
    checks.push({ ...routeA, label: `${routeA.label} (or ${t.traineeMonths} month supernumerary training)` });
    if (trainee.length > 0) warnings.push('Supernumerary training route not yet complete: ' + routeB.filter((c) => !c.met).map((c) => c.label).join(', '));
  }

  return { ...result(method, checks, warnings), route };
}

export function checkTankerDceRevalidation(
  family: TankerFamily,
  q: SeafarerQualifications,
  logs: SeaServiceLog[],
  opts: EligibilityOptions = {},
): EligibilityResult & { route: 'SEA_SERVICE' | 'REFRESHER_COURSE' | null } {
  const rules = opts.rules ?? RULES;
  const method = opts.method ?? rules.duration.defaultMethod;
  const asOf = opts.asOf ?? todayIso();
  const rv = rules.tankerDce.revalidation;
  const src = 'STCW Reg. I/11.3, Code A-I/11 para 3';
  const warnings: string[] = [];

  const windowStart = fromDayNumber(toDayNumber(subtractMonths(asOf, rv.windowMonths)) + 1);
  const onType = verifiedFilter(logs, rules, warnings).filter(
    (l) => logCountsForTanker(l, family, rules) && l.rank !== 'SUPERNUMERARY_TRAINEE',
  );
  const months = monthsOf(periodsOf(onType, windowStart, asOf), method, rules);
  const service = check('service', `Tanker service in preceding ${rv.windowMonths / 12} years`, rv.serviceMonths, months, src);
  const course = hasCourse(q, rv.refresherCourseCodes[family], asOf, windowStart);

  if (service.met) return { ...result(method, [service], warnings), route: 'SEA_SERVICE' };
  if (course) return { ...result(method, [boolCheck('refresher', 'Approved tanker refresher course', true, src)], warnings), route: 'REFRESHER_COURSE' };
  return { ...result(method, [{ ...service, label: `${service.label} (or approved refresher course)` }], warnings), route: null };
}
