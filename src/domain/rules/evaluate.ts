/**
 * Evaluates pathway rules from a rule pack against the user's sea service.
 *
 * Outcomes:
 *  - ELIGIBLE: a verified, countable route is fully met and the prerequisite is held.
 *    Conditions the app cannot check are still listed for the user to confirm.
 *  - NOT_YET: every route is verified and countable, and none is met (or the prerequisite is missing).
 *  - VERIFICATION_REQUIRED: the rule is not verified, or the only routes left are ones the app
 *    cannot verify or measure. Progress is still shown, but no verdict is given.
 */
import {
  checkChiefMateFgEligibility,
  checkMasterFgEligibility,
  cocDate,
  monthsOf,
  periodsOf,
  verifiedFilter,
  type RuleCheck,
  type SeafarerQualifications,
  type SeaServiceLog,
} from '@/src/domain/seatime/seaTimeEngine';
import { RULES, type DurationMethod, type RulesConfig } from '@/src/domain/seatime/rules.config';

import type { Outcome, PathwayRule, ServiceRoute } from './types';

export interface RouteResult {
  id: string;
  label: string;
  verified: boolean;
  countable: boolean;
  met: boolean;
  checks: RuleCheck[];
}

export interface PathwayResult {
  rule: PathwayRule;
  outcome: Outcome;
  /** One sentence explaining the outcome. */
  reason: string;
  prerequisite: RuleCheck | null;
  routes: RouteResult[];
  /** Checks from a built-in engine function (Chief Mate, Master). */
  checks: RuleCheck[];
  confirmations: string[];
  warnings: string[];
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function evaluatePathway(
  rule: PathwayRule,
  q: SeafarerQualifications,
  allLogs: SeaServiceLog[],
  opts: { asOf: string; method: DurationMethod; rules?: RulesConfig },
): PathwayResult {
  const rulesCfg = opts.rules ?? RULES;
  const warnings: string[] = [];
  const base = { rule, prerequisite: null, routes: [], checks: [], confirmations: rule.confirmations, warnings };

  if (rule.status !== 'VERIFIED') {
    return { ...base, outcome: 'VERIFICATION_REQUIRED', reason: `This rule has not been verified against an official source. ${rule.verificationNote}` };
  }

  if (rule.builtin) {
    const fn = rule.builtin === 'CHIEF_MATE_FG' ? checkChiefMateFgEligibility : checkMasterFgEligibility;
    const r = fn(q, allLogs, { asOf: opts.asOf, method: opts.method, rules: rulesCfg });
    return {
      ...base,
      checks: r.checks,
      warnings: r.warnings,
      outcome: r.eligible ? 'ELIGIBLE' : 'NOT_YET',
      reason: r.eligible ? 'The sea-service checks for this rule are met.' : 'Some sea-service checks are not met yet.',
    };
  }

  const logs = verifiedFilter(allLogs.filter((l) => l.signOn <= opts.asOf), rulesCfg, warnings);

  let prerequisite: RuleCheck | null = null;
  if (rule.prerequisiteCoc) {
    const held = !!cocDate(q, rule.prerequisiteCoc);
    prerequisite = { id: 'prereq', label: `Holds ${rule.prerequisiteCoc.replace(/_/g, ' ')} certificate`, required: 1, actual: held ? 1 : 0, unit: 'boolean', met: held, source: rule.reference };
  }

  const unknownKw = new Set<string>();
  const routes: RouteResult[] = rule.routes.map((route: ServiceRoute) => {
    const checks: RuleCheck[] = route.requirements.map((req) => {
      let ls = logs.filter((l) => req.ranks.includes(l.rank));
      if (req.minKw !== undefined) {
        for (const l of ls) if (l.enginePowerKw === undefined) unknownKw.add(l.vesselName ?? l.id);
        ls = ls.filter((l) => l.enginePowerKw !== undefined && l.enginePowerKw >= req.minKw!);
      }
      if (req.minGt !== undefined) ls = ls.filter((l) => l.grossTonnage >= req.minGt!);
      let from: string | undefined;
      if (req.sinceCoc) {
        from = cocDate(q, req.sinceCoc);
        if (!from) ls = [];
      }
      const actual = monthsOf(periodsOf(ls, from, opts.asOf), opts.method, rulesCfg);
      return { id: req.id, label: req.label, required: req.months, actual: round2(actual), unit: 'months', met: actual + 1e-9 >= req.months, source: rule.reference };
    });
    return { id: route.id, label: route.label, verified: route.verified, countable: route.countable, met: checks.length > 0 && checks.every((c) => c.met), checks };
  });
  if (unknownKw.size) warnings.push(`Main engine power is missing for ${[...unknownKw].join(', ')}. Those contracts are not counted until you add it.`);

  const confirmations = [...rule.confirmations, ...rule.notApplied];
  const prereqOk = !prerequisite || prerequisite.met;
  const definitiveMet = routes.some((r) => r.verified && r.countable && r.met);
  const openRoutes = routes.some((r) => !r.verified || !r.countable);

  let outcome: Outcome;
  let reason: string;
  if (!prereqOk) {
    outcome = 'NOT_YET';
    reason = `You need the ${rule.prerequisiteCoc!.replace(/_/g, ' ')} certificate first. Add it to the vault with its issue date.`;
  } else if (definitiveMet) {
    outcome = 'ELIGIBLE';
    reason = 'The sea-service requirement is met. Confirm the conditions below with your MMD.';
  } else if (openRoutes) {
    outcome = 'VERIFICATION_REQUIRED';
    reason = routes.some((r) => !r.countable)
      ? 'This route includes time the app cannot count (such as workshop training). Your progress is shown, but only your MMD can confirm eligibility.'
      : 'You may qualify through a route that could not be verified. Your progress is shown, but no result is given.';
  } else {
    outcome = 'NOT_YET';
    reason = 'The sea-service requirement is not met yet.';
  }
  return { ...base, prerequisite, routes, confirmations, warnings, outcome, reason };
}
