/**
 * Renewal planning and joining readiness. Pure functions over vault documents.
 *
 * Lead times are planning assumptions, not regulations: how long a renewal
 * usually takes to arrange. They are shown as such and the user can change
 * them. Documents with no expiry (or a lifetime validity) never get a renewal
 * task: we never invent an expiry date (brief §9).
 */
import { fromDayNumber, toDayNumber } from '@/src/domain/seatime/seaTimeEngine';

export type ISODate = string;

export interface PlannerDoc {
  id: string;
  category_code: string;
  name: string;
  expiry_date: string | null;
  validity_kind: 'EXPIRES' | 'NO_EXPIRY' | 'LIFETIME';
  revalidation_due: string | null;
  refresher_due: string | null;
  status: 'ACTIVE' | 'ARCHIVED' | 'SUPERSEDED';
}

/** Typical days needed to arrange a renewal. Planning assumptions; editable. */
export const DEFAULT_LEAD_DAYS: Record<string, number> = {
  PASSPORT: 45,
  CDC: 30,
  COC: 60,
  COP: 30,
  GMDSS: 45,
  SID: 45,
  VISA: 30,
  MEDICAL: 14,
  TANKER_BASIC: 30,
  TANKER_ADVANCED: 30,
  EMPLOYMENT_CONTRACT: 14,
};
export const FALLBACK_LEAD_DAYS = 30;
/** Extra safety margin added before each start-by date. */
export const DEFAULT_BUFFER_DAYS = 14;

/** Practical ordering: a visa is applied for on a valid passport. Not a regulation. */
export const DEPENDENCIES: Record<string, string[]> = { VISA: ['PASSPORT'] };

export type DueKind = 'EXPIRY' | 'REVALIDATION' | 'REFRESHER';

export interface RenewalTask {
  id: string;
  documentId: string;
  name: string;
  category: string;
  kind: DueKind;
  due: ISODate;
  leadDays: number;
  /** due − lead − buffer, and earlier if a dependency must be done first. */
  startBy: ISODate;
  /** Days from asOf to startBy; negative means late. */
  slackDays: number;
  dependsOn: string[];
  /** On the longest chain of tasks that must start soonest. */
  critical: boolean;
  /** Due before the end of the planned contract. */
  duringContract: boolean;
}

const addDays = (d: ISODate, n: number) => fromDayNumber(toDayNumber(d) + n);
const diff = (a: ISODate, b: ISODate) => toDayNumber(a) - toDayNumber(b);

export interface PlanOptions {
  asOf: ISODate;
  /** Tasks due within this many days are planned. */
  horizonDays?: number;
  leadDays?: Record<string, number>;
  bufferDays?: number;
  joining?: { date: ISODate; contractMonths: number } | null;
}

/** Last day of a contract that starts on `date` and runs `months` calendar months. */
export function contractEnd(date: ISODate, months: number): ISODate {
  const [y, m, d] = date.split('-').map(Number);
  const total = m - 1 + months;
  const ey = y + Math.floor(total / 12);
  const em = (total % 12) + 1;
  const dim = new Date(Date.UTC(ey, em, 0)).getUTCDate();
  return addDays(`${ey}-${String(em).padStart(2, '0')}-${String(Math.min(d, dim)).padStart(2, '0')}`, -1);
}

export function planRenewals(docs: PlannerDoc[], o: PlanOptions): RenewalTask[] {
  const horizon = addDays(o.asOf, o.horizonDays ?? 365);
  const buffer = o.bufferDays ?? DEFAULT_BUFFER_DAYS;
  const end = o.joining ? contractEnd(o.joining.date, o.joining.contractMonths) : null;
  const lead = (c: string) => o.leadDays?.[c] ?? DEFAULT_LEAD_DAYS[c] ?? FALLBACK_LEAD_DAYS;

  const tasks: RenewalTask[] = [];
  for (const d of docs) {
    if (d.status !== 'ACTIVE') continue;
    const dues: [DueKind, string | null][] = [
      ['EXPIRY', d.validity_kind === 'EXPIRES' ? d.expiry_date : null],
      ['REVALIDATION', d.revalidation_due],
      ['REFRESHER', d.refresher_due],
    ];
    for (const [kind, due] of dues) {
      if (!due || due > horizon) continue;
      const l = lead(d.category_code);
      const startBy = addDays(due, -(l + buffer));
      tasks.push({
        id: `${d.id}:${kind}`, documentId: d.id, name: d.name, category: d.category_code, kind, due, leadDays: l, startBy,
        slackDays: diff(startBy, o.asOf), dependsOn: [], critical: false, duringContract: !!end && due <= end,
      });
    }
  }

  // Dependencies: pull a prerequisite's start-by earlier so it finishes before the dependant starts.
  const byCat = new Map<string, RenewalTask[]>();
  for (const t of tasks) byCat.set(t.category, [...(byCat.get(t.category) ?? []), t]);
  for (const t of tasks) {
    for (const pre of DEPENDENCIES[t.category] ?? []) {
      for (const p of byCat.get(pre) ?? []) {
        t.dependsOn.push(p.id);
        const latestFinish = t.startBy;
        const mustStart = addDays(latestFinish, -p.leadDays);
        if (mustStart < p.startBy) {
          p.startBy = mustStart;
          p.slackDays = diff(mustStart, o.asOf);
        }
      }
    }
  }

  // Critical path: the chain ending at the task with the least slack.
  if (tasks.length) {
    const first = [...tasks].sort((a, b) => a.slackDays - b.slackDays)[0];
    const mark = (t: RenewalTask) => {
      t.critical = true;
      for (const id of t.dependsOn) {
        const p = tasks.find((x) => x.id === id);
        if (p && !p.critical) mark(p);
      }
    };
    mark(first);
    for (const t of tasks) if (t.dependsOn.some((id) => tasks.find((x) => x.id === id)?.critical)) t.critical = true;
  }
  return tasks.sort((a, b) => (a.startBy < b.startBy ? -1 : a.startBy > b.startBy ? 1 : a.due.localeCompare(b.due)));
}

// ---------------------------------------------------------------------------
// Joining readiness
// ---------------------------------------------------------------------------

export type ReadinessState = 'READY' | 'EXPIRES_DURING_CONTRACT' | 'EXPIRED_BY_JOINING' | 'MISSING';

export interface ReadinessItem {
  category: string;
  state: ReadinessState;
  document?: { id: string; name: string; validUntil: ISODate | null };
}

/**
 * Documents commonly asked for when joining, by department. Companies and
 * flags differ, so this is a starting list the user can change, not a rule.
 */
export const DEFAULT_JOINING_LIST: Record<string, string[]> = {
  DECK: ['PASSPORT', 'CDC', 'COC', 'GMDSS', 'MEDICAL', 'BST', 'AFF', 'PSCRB', 'MFA', 'SECURITY', 'INDOS'],
  ENGINE: ['PASSPORT', 'CDC', 'COC', 'MEDICAL', 'BST', 'AFF', 'PSCRB', 'MFA', 'SECURITY', 'INDOS'],
  ETO: ['PASSPORT', 'CDC', 'COC', 'MEDICAL', 'BST', 'AFF', 'PSCRB', 'MFA', 'SECURITY', 'INDOS', 'HIGH_VOLTAGE'],
  DEFAULT: ['PASSPORT', 'CDC', 'MEDICAL', 'BST', 'SECURITY', 'INDOS'],
};

export function joiningListFor(department: string | null): string[] {
  if (department === 'DECK' || department === 'CADET_DECK') return DEFAULT_JOINING_LIST.DECK;
  if (department === 'ENGINE' || department === 'CADET_ENGINE') return DEFAULT_JOINING_LIST.ENGINE;
  if (department === 'ETO') return DEFAULT_JOINING_LIST.ETO;
  return DEFAULT_JOINING_LIST.DEFAULT;
}

/** The date a document stops being usable: the earliest of expiry and revalidation. Null means no end. */
export function validUntil(d: PlannerDoc): ISODate | null {
  const dates = [d.validity_kind === 'EXPIRES' ? d.expiry_date : null, d.revalidation_due].filter((x): x is string => !!x);
  return dates.length ? dates.sort()[0] : null;
}

export function joiningReadiness(docs: PlannerDoc[], required: string[], joining: { date: ISODate; contractMonths: number }) {
  const end = contractEnd(joining.date, joining.contractMonths);
  const items: ReadinessItem[] = required.map((category) => {
    const candidates = docs.filter((d) => d.status === 'ACTIVE' && d.category_code === category);
    if (!candidates.length) return { category, state: 'MISSING' };
    // The document that lasts longest represents the category.
    const best = candidates.sort((a, b) => {
      const va = validUntil(a) ?? '9999-12-31';
      const vb = validUntil(b) ?? '9999-12-31';
      return vb.localeCompare(va);
    })[0];
    const vu = validUntil(best);
    const state: ReadinessState = vu === null || vu >= end ? 'READY' : vu < joining.date ? 'EXPIRED_BY_JOINING' : 'EXPIRES_DURING_CONTRACT';
    return { category, state, document: { id: best.id, name: best.name, validUntil: vu } };
  });
  const ready = items.filter((i) => i.state === 'READY').length;
  return { contractEnd: end, items, ready, total: items.length, score: items.length ? Math.round((ready / items.length) * 100) : 0 };
}
