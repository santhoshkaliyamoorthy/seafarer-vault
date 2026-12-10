import type { SeafarerQualifications, SeaServiceLog } from '@/src/domain/seatime/seaTimeEngine';

import { evaluatePathway } from '../evaluate';
import { IN_DGS_2014 } from '../packs/inDgs2014';
import { nextPathway, ruleByCode } from '../pathways';
import type { PathwayRule } from '../types';

const AS_OF = '2026-12-10';
const opts = { asOf: AS_OF, method: 'CALENDAR' as const };
const rule = (c: string) => ruleByCode(IN_DGS_2014, c);
let n = 0;
const log = (rank: string, signOn: string, signOff: string, extra: Partial<SeaServiceLog> = {}): SeaServiceLog => ({
  id: `l${n++}`, rank: rank as SeaServiceLog['rank'], signOn, signOff, vesselType: 'BULK_CARRIER', grossTonnage: 30_000, isDgsVerified: true, ...extra,
});
const q = (...cocs: [string, string][]): SeafarerQualifications => ({ cocs: cocs.map(([grade, issueDate]) => ({ grade: grade as never, issueDate })) });

describe('rule pack metadata', () => {
  test('every rule carries the required metadata', () => {
    for (const r of IN_DGS_2014.rules) {
      expect(r.authority).toBeTruthy();
      expect(r.jurisdiction).toBe('India');
      expect(r.reference).toMatch(/^Rule \d+/);
      expect(r.sourceUrl).toMatch(/^https:/);
      expect(['VERIFIED', 'UNVERIFIED', 'SUPERSEDED']).toContain(r.status);
      expect(r.verificationNote).toBeTruthy();
      if (r.status === 'VERIFIED') expect(r.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
  test('codes are unique', () => {
    const codes = IN_DGS_2014.rules.map((r) => r.code);
    expect(new Set(codes).size).toBe(codes.length);
  });
});

describe('unverified rules never give a verdict', () => {
  test('Able Seafarer Deck returns Verification required even with lots of service', () => {
    const r = evaluatePathway(rule('IN-AB-DECK'), q(['NWR', '2015-01-01']), [log('AB', '2015-01-01', '2020-12-31')], opts);
    expect(r.outcome).toBe('VERIFICATION_REQUIRED');
    expect(r.routes).toEqual([]);
  });
  test('any rule marked UNVERIFIED is short-circuited', () => {
    const fake: PathwayRule = { ...rule('IN-MEO-II'), status: 'UNVERIFIED' };
    const r = evaluatePathway(fake, q(['MEO_CLASS_IV', '2015-01-01']), [log('THIRD_ENGINEER', '2015-02-01', '2020-01-01', { enginePowerKw: 9000 })], opts);
    expect(r.outcome).toBe('VERIFICATION_REQUIRED');
  });
});

describe('Second Mate (Rule 20)', () => {
  test('12 months as cadet is eligible, with conditions to confirm', () => {
    const r = evaluatePathway(rule('IN-2M-FG'), q(), [log('DECK_CADET', '2025-01-01', '2025-12-31')], opts);
    expect(r.outcome).toBe('ELIGIBLE');
    expect(r.confirmations.join(' ')).toMatch(/bridge watch-keeping/);
  });
  test('short of 12 months: the unverified 36-month route means no verdict', () => {
    const r = evaluatePathway(rule('IN-2M-FG'), q(), [log('DECK_CADET', '2025-01-01', '2025-09-30')], opts);
    expect(r.outcome).toBe('VERIFICATION_REQUIRED');
    expect(r.routes[0].checks[0].actual).toBe(9);
  });
});

describe('MEO Class II (Rule 36)', () => {
  const four = q(['MEO_CLASS_IV', '2022-01-01']);
  test('needs the Class IV first', () => {
    const r = evaluatePathway(rule('IN-MEO-II'), q(), [log('FOURTH_ENGINEER', '2022-01-01', '2023-12-31', { enginePowerKw: 9000 })], opts);
    expect(r.outcome).toBe('NOT_YET');
    expect(r.prerequisite?.met).toBe(false);
  });
  test('12 months after the Class IV on 750 kW or more is eligible', () => {
    const r = evaluatePathway(rule('IN-MEO-II'), four, [log('FOURTH_ENGINEER', '2022-01-01', '2022-12-31', { enginePowerKw: 9000 })], opts);
    expect(r.outcome).toBe('ELIGIBLE');
  });
  test('service before the CoC does not count', () => {
    const r = evaluatePathway(rule('IN-MEO-II'), four, [log('FOURTH_ENGINEER', '2021-01-01', '2022-06-30', { enginePowerKw: 9000 })], opts);
    expect(r.outcome).toBe('NOT_YET');
    expect(r.routes[0].checks[0].actual).toBe(6);
  });
  test('ships under 750 kW, or with unknown power, are not counted', () => {
    const r = evaluatePathway(rule('IN-MEO-II'), four, [
      log('THIRD_ENGINEER', '2022-01-01', '2022-06-30', { enginePowerKw: 500 }),
      log('THIRD_ENGINEER', '2022-07-01', '2022-12-31', { vesselName: 'TEST UNKNOWN KW' }),
    ], opts);
    expect(r.outcome).toBe('NOT_YET');
    expect(r.routes[0].checks[0].actual).toBe(0);
    expect(r.warnings.join(' ')).toMatch(/TEST UNKNOWN KW/);
  });
});

describe('MEO Class I (Rule 37)', () => {
  const held = q(['MEO_CLASS_IV', '2015-01-01'], ['MEO_CLASS_II', '2020-01-01']);
  test('36 months after Class IV, 12 of them after Class II', () => {
    const r = evaluatePathway(rule('IN-MEO-I'), held, [
      log('THIRD_ENGINEER', '2015-01-01', '2017-12-31', { enginePowerKw: 9000 }),
      log('SECOND_ENGINEER', '2020-01-01', '2020-12-31', { enginePowerKw: 9000 }),
    ], opts);
    expect(r.outcome).toBe('ELIGIBLE');
  });
  test('36 months but none after Class II is not yet', () => {
    const r = evaluatePathway(rule('IN-MEO-I'), held, [log('THIRD_ENGINEER', '2015-01-01', '2018-06-30', { enginePowerKw: 9000 })], opts);
    expect(r.outcome).toBe('NOT_YET');
    expect(r.routes[0].checks[1].met).toBe(false);
  });
  test('the unverified 30-month reduction is not applied and is disclosed', () => {
    const r = evaluatePathway(rule('IN-MEO-I'), held, [log('SECOND_ENGINEER', '2020-01-01', '2022-06-30', { enginePowerKw: 9000 })], opts);
    expect(r.outcome).toBe('NOT_YET'); // 30 months, reduction would have made this eligible
    expect(r.confirmations.join(' ')).toMatch(/36 to 30 months/);
  });
});

describe('routes the app cannot count', () => {
  test('MEO Class IV never gives a definitive result', () => {
    const r = evaluatePathway(rule('IN-MEO-IV'), q(), [log('ENGINE_CADET', '2024-01-01', '2025-06-30')], opts);
    expect(r.outcome).toBe('VERIFICATION_REQUIRED');
    expect(r.reason).toMatch(/workshop/);
    expect(r.routes[0].checks[0].actual).toBe(18);
  });
  test('ETO never gives a definitive result', () => {
    expect(evaluatePathway(rule('IN-ETO'), q(), [log('ETO_TRAINEE', '2024-01-01', '2025-06-30')], opts).outcome).toBe('VERIFICATION_REQUIRED');
  });
});

describe('ratings', () => {
  test('15 months in the deck department is eligible for NWR', () => {
    expect(evaluatePathway(rule('IN-NWR'), q(), [log('OS', '2024-01-01', '2025-03-31')], opts).outcome).toBe('ELIGIBLE');
  });
  test('engine service does not count for NWR', () => {
    expect(evaluatePathway(rule('IN-NWR'), q(), [log('WIPER', '2020-01-01', '2025-03-31')], opts).outcome).toBe('VERIFICATION_REQUIRED');
  });
});

describe('built-in deck rules', () => {
  test('Chief Mate uses the engine function and gives a verdict', () => {
    const r = evaluatePathway(rule('IN-CM-FG-3000'), q(['SECOND_MATE_FG', '2020-01-01']), [log('SECOND_OFFICER', '2020-02-01', '2021-12-31')], opts);
    expect(['ELIGIBLE', 'NOT_YET']).toContain(r.outcome);
    expect(r.checks.length).toBeGreaterThan(0);
  });
});

describe('nextPathway', () => {
  test.each([
    ['DECK', [], 'IN-2M-FG'],
    ['CADET_DECK', [], 'IN-2M-FG'],
    ['DECK', ['SECOND_MATE_FG'], 'IN-CM-FG-3000'],
    ['DECK', ['SECOND_MATE_FG', 'CHIEF_MATE_FG'], 'IN-MASTER-FG-3000'],
    ['ENGINE', [], 'IN-MEO-IV'],
    ['ENGINE', ['MEO_CLASS_IV'], 'IN-MEO-II'],
    ['ENGINE', ['MEO_CLASS_IV', 'MEO_CLASS_II'], 'IN-MEO-I'],
    ['ETO', [], 'IN-ETO'],
    ['DECK_RATING', [], 'IN-NWR'],
    ['DECK_RATING', ['NWR'], 'IN-AB-DECK'],
    ['ENGINE_RATING', ['ERWR'], 'IN-AB-ENGINE'],
  ])('%s with %j -> %s', (dept, cocs, code) => {
    const p = nextPathway(dept, 'IN_DGS', q(...cocs.map((c) => [c, '2020-01-01'] as [string, string])));
    expect(p?.kind === 'RULE' && p.rule.code).toBe(code);
  });
  test('top of the pathway and unknown administrations', () => {
    expect(nextPathway('DECK', 'IN_DGS', q(['MASTER_FG', '2020-01-01']))?.kind).toBe('TOP');
    expect(nextPathway('DECK', 'UK_MCA', q())?.kind).toBe('NO_PACK');
    expect(nextPathway('OFFSHORE', 'IN_DGS', q())?.kind).toBe('NO_PACK');
    expect(nextPathway(null, 'IN_DGS', q())).toBeNull();
  });
});
