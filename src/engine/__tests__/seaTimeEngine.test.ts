import {
  calculateStcwDuration,
  checkChiefMateFgEligibility,
  checkMasterFgEligibility,
  checkTankerDceEligibility,
  checkTankerDceRevalidation,
  mergePeriods,
  RuleCheck,
  SeaServiceLog,
  SeafarerQualifications,
} from '../seaTimeEngine';
import { RULES, RulesConfig, Rank } from '../rules.config';

const AS_OF = '2026-12-04';

let seq = 0;
function log(signOn: string, signOff: string, rank: Rank, extra: Partial<SeaServiceLog> = {}): SeaServiceLog {
  return {
    id: `log-${++seq}`,
    signOn,
    signOff,
    rank,
    vesselType: 'BULK_CARRIER',
    grossTonnage: 45_000,
    isDgsVerified: true,
    ...extra,
  };
}

function withRules(patch: (r: RulesConfig) => void): RulesConfig {
  const copy: RulesConfig = JSON.parse(JSON.stringify(RULES));
  patch(copy);
  return copy;
}

const checkById = (r: { checks: RuleCheck[] }, id: string): RuleCheck => r.checks.find((c) => c.id === id)!;

// ---------------------------------------------------------------------------
describe('calculateStcwDuration: partial months', () => {
  test('03 Jan to 02 Jul (non-leap) is 181 days and exactly 6 calendar months', () => {
    const d = calculateStcwDuration([{ start: '2025-01-03', end: '2025-07-02' }]);
    expect(d.totalDays).toBe(181);
    expect(d.calendar).toMatchObject({ months: 6, days: 0 });
    expect(d.flat30).toMatchObject({ months: 6, days: 1 });
  });

  test('15 Sep to 14 Feb is 153 days and exactly 5 calendar months', () => {
    const d = calculateStcwDuration([{ start: '2025-09-15', end: '2026-02-14' }]);
    expect(d.totalDays).toBe(153);
    expect(d.calendar).toMatchObject({ months: 5, days: 0 });
    expect(d.flat30).toMatchObject({ months: 5, days: 3 });
  });

  test('both contracts: calendar 11m 0d vs flat 11m 4d, 334 days', () => {
    const d = calculateStcwDuration([
      { start: '2025-01-03', end: '2025-07-02' },
      { start: '2025-09-15', end: '2026-02-14' },
    ]);
    expect(d.totalDays).toBe(334);
    expect(d.calendar).toMatchObject({ months: 11, days: 0 });
    expect(d.flat30).toMatchObject({ months: 11, days: 4 });
  });

  test('10 Mar to 20 Apr is 1 month and 11 days', () => {
    const d = calculateStcwDuration([{ start: '2025-03-10', end: '2025-04-20' }]);
    expect(d.totalDays).toBe(42);
    expect(d.calendar).toMatchObject({ months: 1, days: 11 });
    expect(d.flat30).toMatchObject({ months: 1, days: 12 });
  });

  test('leftover days are pooled across contracts at 30 days a month', () => {
    const d = calculateStcwDuration([
      { start: '2025-01-01', end: '2025-01-20' },
      { start: '2025-03-01', end: '2025-03-20' },
    ]);
    expect(d.calendar).toMatchObject({ months: 1, days: 10 });
    expect(d.calendar.decimalMonths).toBeCloseTo(1 + 10 / 30);
  });

  test('a whole February is one calendar month but only 28 flat days', () => {
    const d = calculateStcwDuration([{ start: '2025-02-01', end: '2025-02-28' }]);
    expect(d.calendar).toMatchObject({ months: 1, days: 0 });
    expect(d.flat30).toMatchObject({ months: 0, days: 28 });
  });

  test('a single-day contract counts as 1 day', () => {
    const d = calculateStcwDuration([{ start: '2025-05-05', end: '2025-05-05' }]);
    expect(d.totalDays).toBe(1);
    expect(d.calendar).toMatchObject({ months: 0, days: 1 });
  });

  test('empty input is zero', () => {
    expect(calculateStcwDuration([])).toMatchObject({ totalDays: 0, calendar: { months: 0, days: 0 } });
  });
});

describe('calculateStcwDuration: leap years', () => {
  test('03 Jan to 02 Jul in a leap year is 182 days and still 6 months', () => {
    const d = calculateStcwDuration([{ start: '2024-01-03', end: '2024-07-02' }]);
    expect(d.totalDays).toBe(182);
    expect(d.calendar).toMatchObject({ months: 6, days: 0 });
    expect(d.flat30).toMatchObject({ months: 6, days: 2 });
  });

  test('01 Dec to 29 Feb (leap) is 3 months, 91 days', () => {
    const d = calculateStcwDuration([{ start: '2023-12-01', end: '2024-02-29' }]);
    expect(d.totalDays).toBe(91);
    expect(d.calendar).toMatchObject({ months: 3, days: 0 });
  });

  test('01 Dec to 28 Feb (non-leap) is 3 months, 90 days', () => {
    const d = calculateStcwDuration([{ start: '2024-12-01', end: '2025-02-28' }]);
    expect(d.totalDays).toBe(90);
    expect(d.calendar).toMatchObject({ months: 3, days: 0 });
  });

  test('01 Dec to 28 Feb in a leap year is 2 months 28 days', () => {
    const d = calculateStcwDuration([{ start: '2023-12-01', end: '2024-02-28' }]);
    expect(d.calendar).toMatchObject({ months: 2, days: 28 });
  });

  test('31 Jan start: month ends on the last day of February', () => {
    expect(calculateStcwDuration([{ start: '2025-01-31', end: '2025-02-28' }]).calendar).toMatchObject({ months: 1, days: 0 });
    expect(calculateStcwDuration([{ start: '2024-01-31', end: '2024-02-29' }]).calendar).toMatchObject({ months: 1, days: 0 });
    expect(calculateStcwDuration([{ start: '2024-01-31', end: '2024-02-28' }]).calendar).toMatchObject({ months: 0, days: 29 });
  });

  test('29 Feb sign-on: one month ends 28 Mar', () => {
    const d = calculateStcwDuration([{ start: '2024-02-29', end: '2024-03-28' }]);
    expect(d.calendar).toMatchObject({ months: 1, days: 0 });
  });

  test('rejects 29 Feb in a non-leap year', () => {
    expect(() => calculateStcwDuration([{ start: '2025-02-29', end: '2025-03-10' }])).toThrow(/Invalid calendar date/);
  });
});

describe('calculateStcwDuration: overlapping contracts', () => {
  test('partly overlapping contracts count each day once', () => {
    const d = calculateStcwDuration([
      { start: '2025-01-01', end: '2025-03-31' },
      { start: '2025-03-15', end: '2025-05-31' },
    ]);
    expect(d.overlapDays).toBe(17);
    expect(d.totalDays).toBe(151);
    expect(d.mergedPeriods).toEqual([{ start: '2025-01-01', end: '2025-05-31' }]);
    expect(d.calendar).toMatchObject({ months: 5, days: 0 });
  });

  test('a contract inside another adds nothing', () => {
    const d = calculateStcwDuration([
      { start: '2025-01-01', end: '2025-06-30' },
      { start: '2025-02-01', end: '2025-02-28' },
    ]);
    expect(d.overlapDays).toBe(28);
    expect(d.calendar).toMatchObject({ months: 6, days: 0 });
  });

  test('order of input does not matter', () => {
    const a = calculateStcwDuration([
      { start: '2025-03-15', end: '2025-05-31' },
      { start: '2025-01-01', end: '2025-03-31' },
    ]);
    expect(a.totalDays).toBe(151);
  });

  test('back-to-back contracts are not merged and each counts its own months', () => {
    const { merged, overlapDays } = mergePeriods([
      { start: '2025-01-03', end: '2025-02-02' },
      { start: '2025-02-03', end: '2025-03-02' },
    ]);
    expect(merged).toHaveLength(2);
    expect(overlapDays).toBe(0);
    const d = calculateStcwDuration(merged);
    expect(d.calendar).toMatchObject({ months: 2, days: 0 });
  });

  test('rejects sign-off before sign-on', () => {
    expect(() => calculateStcwDuration([{ start: '2025-05-10', end: '2025-05-01' }])).toThrow(/before sign-on/);
  });
});

// ---------------------------------------------------------------------------
describe('checkChiefMateFgEligibility', () => {
  const q: SeafarerQualifications = { cocs: [{ grade: 'SECOND_MATE_FG', issueDate: '2022-01-01' }] };

  test('eligible with 18 months, 12 of them on >= 3000 GT', () => {
    const r = checkChiefMateFgEligibility(
      q,
      [
        log('2022-01-01', '2022-12-31', 'THIRD_OFFICER'),
        log('2023-02-01', '2023-07-31', 'SECOND_OFFICER', { grossTonnage: 2_000 }),
      ],
      { asOf: AS_OF },
    );
    expect(checkById(r, 'total').actual).toBe(18);
    expect(checkById(r, 'large').actual).toBe(12);
    expect(r.eligible).toBe(true);
  });

  test('not eligible when under 6 months on >= 3000 GT', () => {
    const r = checkChiefMateFgEligibility(
      q,
      [
        log('2022-01-01', '2022-04-30', 'THIRD_OFFICER'),
        log('2023-01-01', '2024-02-29', 'SECOND_OFFICER', { grossTonnage: 2_000 }),
      ],
      { asOf: AS_OF },
    );
    expect(checkById(r, 'total').met).toBe(true);
    expect(checkById(r, 'large')).toMatchObject({ actual: 4, met: false });
    expect(r.eligible).toBe(false);
  });

  test('ignores service before the CoC, cadet time and ships under 500 GT', () => {
    const r = checkChiefMateFgEligibility(
      q,
      [
        log('2021-07-01', '2021-12-31', 'THIRD_OFFICER'),
        log('2020-01-01', '2020-12-31', 'DECK_CADET'),
        log('2022-01-01', '2022-06-30', 'THIRD_OFFICER', { grossTonnage: 400 }),
      ],
      { asOf: AS_OF },
    );
    expect(checkById(r, 'total').actual).toBe(0);
  });

  test('fails without a Second Mate CoC', () => {
    const r = checkChiefMateFgEligibility({ cocs: [] }, [], { asOf: AS_OF });
    expect(checkById(r, 'coc').met).toBe(false);
  });

  test('the method changes the answer near the threshold', () => {
    // 18 whole calendar months, but only 539 days: four non-leap Februaries are
    // 4 calendar months yet only 112 days.
    const logs = [
      log('2022-02-01', '2022-02-28', 'THIRD_OFFICER'),
      log('2023-02-01', '2023-02-28', 'THIRD_OFFICER'),
      log('2026-02-01', '2026-02-28', 'THIRD_OFFICER'),
      log('2025-02-01', '2025-02-28', 'THIRD_OFFICER'),
      log('2022-04-01', '2022-09-30', 'THIRD_OFFICER'),
      log('2023-04-01', '2023-09-30', 'THIRD_OFFICER'),
      log('2024-04-01', '2024-05-31', 'THIRD_OFFICER'),
    ];
    const cal = checkChiefMateFgEligibility(q, logs, { asOf: AS_OF, method: 'CALENDAR' });
    const flat = checkChiefMateFgEligibility(q, logs, { asOf: AS_OF, method: 'FLAT_30' });
    expect(checkById(cal, 'total').actual).toBe(18);
    expect(cal.eligible).toBe(true);
    expect(checkById(flat, 'total').actual).toBeLessThan(18);
    expect(flat.eligible).toBe(false);
  });
});

// ---------------------------------------------------------------------------
describe('checkMasterFgEligibility: 30 vs 36 month rule', () => {
  const q: SeafarerQualifications = {
    cocs: [
      { grade: 'SECOND_MATE_FG', issueDate: '2018-01-01' },
      { grade: 'CHIEF_MATE_FG', issueDate: '2021-01-01' },
    ],
  };

  test('12 months as Chief Officer on >= 3000 GT: 30 months is enough', () => {
    const r = checkMasterFgEligibility(
      q,
      [log('2018-01-01', '2019-06-30', 'SECOND_OFFICER'), log('2021-01-01', '2021-12-31', 'CHIEF_OFFICER')],
      { asOf: AS_OF },
    );
    expect(r.reductionMonths).toBe(6);
    expect(r.requiredTotalMonths).toBe(30);
    expect(checkById(r, 'total').actual).toBe(30);
    expect(r.eligible).toBe(true);
  });

  test('same 30 months as Second Officer: 36 still needed', () => {
    const r = checkMasterFgEligibility(
      q,
      [log('2018-01-01', '2019-06-30', 'SECOND_OFFICER'), log('2021-01-01', '2021-12-31', 'SECOND_OFFICER')],
      { asOf: AS_OF },
    );
    expect(r.requiredTotalMonths).toBe(36);
    expect(checkById(r, 'total')).toMatchObject({ actual: 30, met: false });
    expect(r.eligible).toBe(false);
  });

  test('6 months as Chief Officer: pro rata reduction to 33', () => {
    const r = checkMasterFgEligibility(
      q,
      [
        log('2018-01-01', '2019-06-30', 'SECOND_OFFICER'),
        log('2021-01-01', '2021-06-30', 'CHIEF_OFFICER'),
        log('2021-07-01', '2021-12-31', 'SECOND_OFFICER'),
      ],
      { asOf: AS_OF },
    );
    expect(r.reductionMonths).toBe(3);
    expect(r.requiredTotalMonths).toBe(33);
    expect(r.eligible).toBe(false);
  });

  test('pro rata switched off: 6 months as Chief Officer gives no reduction', () => {
    const rules = withRules((x) => {
      x.masterFG.chiefOfficerReduction.proRata = false;
    });
    const r = checkMasterFgEligibility(
      q,
      [log('2018-01-01', '2019-06-30', 'SECOND_OFFICER'), log('2021-01-01', '2021-06-30', 'CHIEF_OFFICER')],
      { asOf: AS_OF, rules },
    );
    expect(r.reductionMonths).toBe(0);
  });

  test('reduction is capped at 6 months even with 24 months as Chief Officer', () => {
    const r = checkMasterFgEligibility(q, [log('2021-01-01', '2022-12-31', 'CHIEF_OFFICER')], { asOf: AS_OF });
    expect(r.reductionMonths).toBe(6);
    expect(r.requiredTotalMonths).toBe(30);
    expect(checkById(r, 'total').actual).toBe(24);
    expect(r.eligible).toBe(false);
  });

  test('C/O time before the Chief Mate CoC gives no reduction by default', () => {
    const logs = [log('2018-01-01', '2019-06-30', 'SECOND_OFFICER'), log('2020-01-01', '2020-12-31', 'CHIEF_OFFICER')];
    const strict = checkMasterFgEligibility(q, logs, { asOf: AS_OF });
    expect(strict.reductionMonths).toBe(0);
    expect(strict.requiredTotalMonths).toBe(36);

    const lenient = checkMasterFgEligibility(q, logs, {
      asOf: AS_OF,
      rules: withRules((x) => {
        x.masterFG.chiefOfficerReduction.requireChiefMateCocHeld = false;
      }),
    });
    expect(lenient.reductionMonths).toBe(6);
  });

  test('Chief Officer time on a ship under 3000 GT does not reduce the 36', () => {
    const r = checkMasterFgEligibility(
      q,
      [log('2018-01-01', '2019-06-30', 'SECOND_OFFICER'), log('2021-01-01', '2021-12-31', 'CHIEF_OFFICER', { grossTonnage: 2_500 })],
      { asOf: AS_OF },
    );
    expect(r.reductionMonths).toBe(0);
  });

  test('500-3000 GT service counts in full, but 18 months must be on >= 3000 GT', () => {
    const r = checkMasterFgEligibility(
      q,
      [
        log('2018-01-01', '2020-06-30', 'SECOND_OFFICER', { grossTonnage: 2_500 }), // 30 months
        log('2021-01-01', '2021-12-31', 'SECOND_OFFICER'), // 12 months, large
      ],
      { asOf: AS_OF },
    );
    expect(checkById(r, 'total')).toMatchObject({ actual: 42, met: true });
    expect(checkById(r, 'large')).toMatchObject({ actual: 12, met: false });
    expect(r.eligible).toBe(false);
  });

  test('needs 12 months after the Chief Mate CoC, 6 of them on >= 3000 GT', () => {
    const r = checkMasterFgEligibility(
      q,
      [
        log('2018-01-01', '2020-12-31', 'SECOND_OFFICER'), // 36 before CM CoC
        log('2021-01-01', '2021-04-30', 'SECOND_OFFICER'), // 4 after, large
        log('2021-06-01', '2021-11-30', 'SECOND_OFFICER', { grossTonnage: 1_500 }),
      ],
      { asOf: AS_OF },
    );
    expect(checkById(r, 'postCm')).toMatchObject({ actual: 10, met: false });
    expect(checkById(r, 'postCmLarge')).toMatchObject({ actual: 4, met: false });
  });

  test('without a Chief Mate CoC the CoC check fails', () => {
    const r = checkMasterFgEligibility({ cocs: [{ grade: 'SECOND_MATE_FG', issueDate: '2018-01-01' }] }, [], { asOf: AS_OF });
    expect(checkById(r, 'coc').met).toBe(false);
    expect(r.eligible).toBe(false);
  });

  test('overlapping C/O contracts are not double counted', () => {
    const r = checkMasterFgEligibility(
      q,
      [
        log('2018-01-01', '2019-06-30', 'SECOND_OFFICER'),
        log('2021-01-01', '2021-12-31', 'CHIEF_OFFICER'),
        log('2021-06-01', '2021-08-31', 'CHIEF_OFFICER'), // duplicate entry
      ],
      { asOf: AS_OF },
    );
    expect(checkById(r, 'total').actual).toBe(30);
    expect(r.reductionMonths).toBe(6);
  });

  test('unverified contracts warn by default and are dropped when configured', () => {
    const logs = [
      log('2018-01-01', '2019-06-30', 'SECOND_OFFICER'),
      log('2021-01-01', '2021-12-31', 'CHIEF_OFFICER', { isDgsVerified: false }),
    ];
    const lenient = checkMasterFgEligibility(q, logs, { asOf: AS_OF });
    expect(lenient.eligible).toBe(true);
    expect(lenient.warnings.join(' ')).toMatch(/not yet verified/);

    const strict = checkMasterFgEligibility(q, logs, {
      asOf: AS_OF,
      rules: withRules((x) => {
        x.verification.countOnlyDgsVerified = true;
      }),
    });
    expect(strict.eligible).toBe(false);
  });
});

// ---------------------------------------------------------------------------
describe('checkTankerDceEligibility (advanced)', () => {
  const oilQ: SeafarerQualifications = {
    cocs: [],
    dces: [{ type: 'BASIC_OIL_CHEM', issueDate: '2020-01-01' }],
    courses: [
      { code: 'ADV_OIL_TANKER', completedOn: '2024-01-15' },
      { code: 'OIL_TANKER_CARGO_SIMULATOR', completedOn: '2024-01-20' },
      { code: 'ADV_CHEM_TANKER', completedOn: '2024-02-15' },
    ],
  };
  const tanker = (signOn: string, signOff: string, extra: Partial<SeaServiceLog> = {}) =>
    log(signOn, signOff, 'THIRD_OFFICER', { vesselType: 'OIL_TANKER', grossTonnage: 60_000, ...extra });

  test('3 months on oil tankers in the last 60 months: eligible by sea service', () => {
    const r = checkTankerDceEligibility('OIL', oilQ, [tanker('2024-03-01', '2024-05-31')], { asOf: AS_OF });
    expect(r.route).toBe('SEA_SERVICE');
    expect(r.eligible).toBe(true);
  });

  test('service older than 60 months does not count', () => {
    const r = checkTankerDceEligibility('OIL', oilQ, [tanker('2021-01-01', '2021-03-31')], { asOf: AS_OF });
    expect(r.eligible).toBe(false);
  });

  test('a contract straddling the window start counts only the part inside', () => {
    // Window starts 2021-12-05; 05 Dec to 04 Feb is 2 months.
    const r = checkTankerDceEligibility('OIL', oilQ, [tanker('2021-11-05', '2022-02-04')], { asOf: AS_OF });
    expect(checkById(r, 'service').actual).toBe(2);
    expect(r.eligible).toBe(false);
  });

  test('oil service needs the simulator course too', () => {
    const q = { ...oilQ, courses: oilQ.courses!.filter((c) => c.code !== 'OIL_TANKER_CARGO_SIMULATOR') };
    const r = checkTankerDceEligibility('OIL', q, [tanker('2024-03-01', '2024-05-31')], { asOf: AS_OF });
    expect(checkById(r, 'extraCourse').met).toBe(false);
    expect(r.eligible).toBe(false);
  });

  test('1 month supernumerary with 3 loads and 3 discharges: eligible by onboard training', () => {
    const r = checkTankerDceEligibility(
      'OIL',
      oilQ,
      [tanker('2025-01-10', '2025-02-09', { rank: 'SUPERNUMERARY_TRAINEE', loadingOps: 3, dischargeOps: 3 })],
      { asOf: AS_OF },
    );
    expect(r.route).toBe('ONBOARD_TRAINING');
    expect(r.eligible).toBe(true);
  });

  test('onboard training with only 2 discharges is not enough', () => {
    const r = checkTankerDceEligibility(
      'OIL',
      oilQ,
      [tanker('2025-01-10', '2025-02-09', { rank: 'SUPERNUMERARY_TRAINEE', loadingOps: 3, dischargeOps: 2 })],
      { asOf: AS_OF },
    );
    expect(r.eligible).toBe(false);
    expect(r.warnings.join(' ')).toMatch(/Discharge operations/);
  });

  test('oil/chem tanker without a cargo certificate does not count (default)', () => {
    const r = checkTankerDceEligibility('OIL', oilQ, [tanker('2024-03-01', '2024-05-31', { vesselType: 'OIL_CHEM_TANKER' })], {
      asOf: AS_OF,
    });
    expect(r.eligible).toBe(false);
    expect(r.warnings.join(' ')).toMatch(/cargo certificate/);
  });

  test('oil/chem tanker counts only for the cargo families on the certificate', () => {
    const logs = [tanker('2024-03-01', '2024-05-31', { vesselType: 'OIL_CHEM_TANKER', cargoFamiliesCertified: ['CHEMICAL'] })];
    expect(checkTankerDceEligibility('CHEMICAL', oilQ, logs, { asOf: AS_OF }).eligible).toBe(true);
    expect(checkTankerDceEligibility('OIL', oilQ, logs, { asOf: AS_OF }).eligible).toBe(false);
  });

  test('with the cargo-certificate switch off, oil/chem service counts for both', () => {
    const rules = withRules((x) => {
      x.tankerDce.requireCargoCertificateForOilChem = false;
    });
    const logs = [tanker('2024-03-01', '2024-05-31', { vesselType: 'OIL_CHEM_TANKER' })];
    expect(checkTankerDceEligibility('OIL', oilQ, logs, { asOf: AS_OF, rules }).eligible).toBe(true);
    expect(checkTankerDceEligibility('CHEMICAL', oilQ, logs, { asOf: AS_OF, rules }).eligible).toBe(true);
  });

  test('gas DCE needs the basic gas DCE, not oil & chemical', () => {
    const q = { ...oilQ, courses: [...oilQ.courses!, { code: 'ADV_GAS_TANKER', completedOn: '2024-01-01' }] };
    const r = checkTankerDceEligibility('GAS', q, [tanker('2024-03-01', '2024-05-31', { vesselType: 'GAS_TANKER' })], { asOf: AS_OF });
    expect(checkById(r, 'basic').met).toBe(false);
  });

  test('expired basic DCE fails', () => {
    const q = { ...oilQ, dces: [{ type: 'BASIC_OIL_CHEM' as const, issueDate: '2018-01-01', expiryDate: '2023-01-01' }] };
    const r = checkTankerDceEligibility('OIL', q, [tanker('2024-03-01', '2024-05-31')], { asOf: AS_OF });
    expect(checkById(r, 'basic').met).toBe(false);
  });

  test('bulk carrier time never counts', () => {
    const r = checkTankerDceEligibility('OIL', oilQ, [log('2024-01-01', '2024-12-31', 'SECOND_OFFICER')], { asOf: AS_OF });
    expect(r.eligible).toBe(false);
  });
});

describe('checkTankerDceRevalidation', () => {
  const q: SeafarerQualifications = { cocs: [], courses: [] };
  const tanker = (signOn: string, signOff: string) =>
    log(signOn, signOff, 'CHIEF_OFFICER', { vesselType: 'CHEMICAL_TANKER', grossTonnage: 20_000 });

  test('3 months in the preceding 5 years revalidates', () => {
    const r = checkTankerDceRevalidation('CHEMICAL', q, [tanker('2023-01-01', '2023-03-31')], { asOf: AS_OF });
    expect(r.route).toBe('SEA_SERVICE');
    expect(r.eligible).toBe(true);
  });

  test('without service, a refresher course in the window revalidates', () => {
    const withCourse = { ...q, courses: [{ code: 'TANKER_REFRESHER_CHEM', completedOn: '2026-06-01' }] };
    const r = checkTankerDceRevalidation('CHEMICAL', withCourse, [], { asOf: AS_OF });
    expect(r.route).toBe('REFRESHER_COURSE');
    expect(r.eligible).toBe(true);
  });

  test('old service and an old course do not revalidate', () => {
    const old = { ...q, courses: [{ code: 'TANKER_REFRESHER_CHEM', completedOn: '2020-06-01' }] };
    const r = checkTankerDceRevalidation('CHEMICAL', old, [tanker('2019-01-01', '2019-06-30')], { asOf: AS_OF });
    expect(r.route).toBeNull();
    expect(r.eligible).toBe(false);
  });
});
