/**
 * Which pathway applies to the user next, from their department and the
 * certificates in the vault.
 */
import type { SeafarerQualifications } from '@/src/domain/seatime/seaTimeEngine';

import { IN_DGS_2014 } from './packs/inDgs2014';
import type { PathwayRule, RulePack } from './types';

export const RULE_PACKS: Record<string, RulePack> = { IN_DGS: IN_DGS_2014 };

export function ruleByCode(pack: RulePack, code: string): PathwayRule {
  const r = pack.rules.find((x) => x.code === code);
  if (!r) throw new Error(`Unknown rule ${code}`);
  return r;
}

export type NextPathway = { kind: 'RULE'; rule: PathwayRule } | { kind: 'TOP'; message: string } | { kind: 'NO_PACK'; message: string };

export function nextPathway(
  department: string | null,
  administration: string | null,
  q: SeafarerQualifications,
): NextPathway | null {
  if (!department) return null;
  const pack = RULE_PACKS[administration ?? 'IN_DGS'];
  if (!pack) {
    return { kind: 'NO_PACK', message: 'Rules for this administration have not been verified yet, so no eligibility result can be given.' };
  }
  const has = (g: string) => q.cocs.some((c) => c.grade === g);
  const pick = (code: string): NextPathway => ({ kind: 'RULE', rule: ruleByCode(pack, code) });
  switch (department) {
    case 'DECK':
    case 'CADET_DECK':
      if (has('MASTER_FG')) return { kind: 'TOP', message: 'You hold a Master (FG) CoC, the top of the deck pathway.' };
      if (has('CHIEF_MATE_FG')) return pick('IN-MASTER-FG-3000');
      if (has('SECOND_MATE_FG')) return pick('IN-CM-FG-3000');
      return pick('IN-2M-FG');
    case 'ENGINE':
    case 'CADET_ENGINE':
      if (has('MEO_CLASS_I')) return { kind: 'TOP', message: 'You hold an MEO Class I CoC, the top of the engine pathway.' };
      if (has('MEO_CLASS_II')) return pick('IN-MEO-I');
      if (has('MEO_CLASS_IV')) return pick('IN-MEO-II');
      return pick('IN-MEO-IV');
    case 'ETO':
      if (has('ETO_COC')) return { kind: 'TOP', message: 'You hold an ETO CoC.' };
      return pick('IN-ETO');
    case 'DECK_RATING':
      if (has('AB_DECK')) return { kind: 'TOP', message: 'You hold an Able Seafarer Deck certificate. Officer pathways are not covered yet.' };
      return has('NWR') ? pick('IN-AB-DECK') : pick('IN-NWR');
    case 'ENGINE_RATING':
      if (has('AB_ENGINE')) return { kind: 'TOP', message: 'You hold an Able Seafarer Engine certificate. Officer pathways are not covered yet.' };
      return has('ERWR') ? pick('IN-AB-ENGINE') : pick('IN-ERWR');
    default:
      return { kind: 'NO_PACK', message: 'Rules for this department have not been verified yet, so no eligibility result can be given.' };
  }
}
