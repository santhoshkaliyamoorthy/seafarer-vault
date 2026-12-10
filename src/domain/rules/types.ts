/**
 * Rule packs: every qualification rule the app evaluates, with the metadata the
 * brief requires (§9): authority, jurisdiction, reference, source, effective
 * date, last verified date, version and status.
 *
 * A rule whose status is not VERIFIED never produces a definitive result: the
 * evaluator returns VERIFICATION_REQUIRED.
 */
import type { CocGrade } from '@/src/domain/seatime/seaTimeEngine';

export type RuleStatus = 'VERIFIED' | 'UNVERIFIED' | 'SUPERSEDED';
export type Outcome = 'ELIGIBLE' | 'NOT_YET' | 'VERIFICATION_REQUIRED';

export interface RuleMeta {
  code: string;
  title: string;
  authority: string;
  jurisdiction: string;
  /** Rule / regulation / circular number as printed. */
  reference: string;
  sourceUrl: string | null;
  effectiveFrom: string | null;
  lastVerified: string | null;
  status: RuleStatus;
  /** How it was verified, or why it is not. Shown on the rule details. */
  verificationNote: string;
}

/** Sea service in the listed ranks, all of which must be met for the route. */
export interface ServiceRequirement {
  id: string;
  label: string;
  months: number;
  ranks: readonly string[];
  /** Only ships of at least this main-engine power count. Logs with unknown power are excluded with a warning. */
  minKw?: number;
  /** Only ships of at least this gross tonnage count. */
  minGt?: number;
  /** Only service after this certificate was issued counts. */
  sinceCoc?: CocGrade;
}

/** One way to qualify, e.g. "12 months in an approved training programme" or "36 months in the deck department". */
export interface ServiceRoute {
  id: string;
  label: string;
  /** False when this route's wording could not be confirmed in the official text. */
  verified: boolean;
  /** False when the app cannot measure the requirement (e.g. it includes workshop training). */
  countable: boolean;
  requirements: ServiceRequirement[];
}

export interface PathwayRule extends RuleMeta {
  pathway: string;
  target: CocGrade;
  prerequisiteCoc?: CocGrade;
  routes: ServiceRoute[];
  /** Conditions the app cannot check; the user must confirm them with the administration. */
  confirmations: string[];
  /** Parts of the rule deliberately not applied because they could not be verified. */
  notApplied: string[];
  /** Evaluated by a dedicated, separately tested engine function. */
  builtin?: 'CHIEF_MATE_FG' | 'MASTER_FG';
}

export interface RulePack {
  code: string;
  version: string;
  jurisdiction: string;
  title: string;
  effectiveFrom: string;
  lastVerified: string;
  rules: PathwayRule[];
}
