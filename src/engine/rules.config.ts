/**
 * Sea-time rule values, all in one place.
 *
 * Every number the engine compares against lives here, so a rule change
 * (for example a new MS (STCW) Rules notification) means editing this file
 * only. Each block records its source and its audit status:
 *   VERIFIED   - checked against the cited primary source (Dec 2026)
 *   CORRECTED  - the earlier draft rule was wrong; value here follows the source
 *   UNVERIFIED - no primary source found; kept as a switch, review before relying on it
 */

export type DurationMethod = 'CALENDAR' | 'FLAT_30';

export type Rank =
  | 'MASTER'
  | 'CHIEF_OFFICER'
  | 'SECOND_OFFICER'
  | 'THIRD_OFFICER'
  | 'JUNIOR_OFFICER'
  | 'DECK_CADET'
  | 'SUPERNUMERARY_TRAINEE'
  | 'OTHER';

export const RULES = {
  version: '2026-12-04',

  duration: {
    /**
     * VERIFIED. "Month" means a calendar month or 30 days made up of periods
     * of less than one month.
     * Source: STCW Reg. I/1 (definition), mirrored in MS (STCW for Seafarers)
     * Rules 2014, Rule 4(31) (India).
     * Both methods are offered; CALENDAR is the literal reading of the definition.
     */
    defaultMethod: 'CALENDAR' as DurationMethod,
    daysPerResidualMonth: 30,
    /** Sign-on and sign-off days both count. */
    inclusiveEndDate: true,
  },

  /**
   * Chief Mate, ships of 3000 GT or more (Foreign Going).
   * VERIFIED. Source: MS (STCW for Seafarers) Rules 2014, Rule 21(2);
   * same in draft MS (STCW) Rules 2026, Rule 25(2).
   */
  chiefMateFG: {
    requiredCoc: 'SECOND_MATE_FG' as const,
    minQualifyingGT: 500,
    totalMonths: 18,
    /** Of the total, at least this many months on ships of 3000 GT or more. */
    largeShipGT: 3000,
    largeShipMonths: 6,
    /** Capacities that count as officer-in-charge-of-navigational-watch service. */
    qualifyingRanks: ['CHIEF_OFFICER', 'SECOND_OFFICER', 'THIRD_OFFICER', 'JUNIOR_OFFICER'] as Rank[],
  },

  /**
   * Master, ships of 3000 GT or more (Foreign Going).
   * VERIFIED (with correction). Source: MS (STCW for Seafarers) Rules 2014,
   * Rule 22(2)(b)-(c); same in draft MS (STCW) Rules 2026, Rule 26(2).
   *  - 36 months OICNW service on ships >= 500 GT,
   *  - incl. >= 18 months on ships >= 3000 GT,
   *  - >= 12 months after obtaining the Chief Mate CoC, of which >= 6 on >= 3000 GT,
   *  - 36 reduced to 30 if 12 months served as Chief Mate on >= 3000 GT, "or pro rata".
   * The "1.5x credit capped at 6 months" in the earlier draft gives the same
   * answer as this pro-rata reduction; the engine models it as the rule is written.
   * CORRECTED: there is no reduced "pro-rata factor" for 500-3000 GT service.
   * That service counts in full toward the 36, but at least 18 must be on >= 3000 GT.
   */
  masterFG: {
    requiredCoc: 'CHIEF_MATE_FG' as const,
    serviceCountsFromCoc: 'SECOND_MATE_FG' as const,
    minQualifyingGT: 500,
    totalMonths: 36,
    largeShipGT: 3000,
    largeShipMonths: 18,
    postChiefMateCocMonths: 12,
    postChiefMateCocLargeShipMonths: 6,
    chiefOfficerReduction: {
      /** 12 months as Chief Mate on >= 3000 GT reduces 36 to 30. */
      chiefOfficerMonthsForFullReduction: 12,
      maxReductionMonths: 6,
      minGT: 3000,
      /** Rule text says "or pro rata". false = all-or-nothing at 12 months. */
      proRata: true,
      /**
       * UNVERIFIED as written law. The rule says "served as Chief Mate" without saying
       * the CoC must already be held. Default true follows MMD practice: C/O time
       * only earns the reduction once the Chief Mate (FG) CoC is held.
       */
      requireChiefMateCocHeld: true,
    },
    qualifyingRanks: ['CHIEF_OFFICER', 'SECOND_OFFICER', 'THIRD_OFFICER', 'JUNIOR_OFFICER'] as Rank[],
  },

  /**
   * Advanced tanker training (DCE Level 2).
   * CORRECTED. Source: MS (STCW for Seafarers) Rules 2014, Rules 52(4), 53, 54;
   * STCW Reg. V/1-1 paras 4 and 6, V/1-2 para 4.
   *  Route A: 3 months approved sea service on that tanker type within the last 60 months.
   *  Route B: 1 month (not 6) approved onboard training in a supernumerary capacity,
   *           with >= 3 loading and >= 3 unloading operations, in a training record book.
   *  Plus the approved advanced course (and, for oil, a full-mission liquid cargo
   *  handling simulator course for deck officers, Rule 52(4)(c)).
   */
  tankerDce: {
    serviceMonths: 3,
    windowMonths: 60,
    traineeMonths: 1,
    traineeMinLoadingOps: 3,
    traineeMinDischargeOps: 3,
    /** Course codes the app stores on completed courses. Labels are local shorthand. */
    advancedCourseCodes: {
      OIL: ['ADV_OIL_TANKER'],
      CHEMICAL: ['ADV_CHEM_TANKER'],
      GAS: ['ADV_GAS_TANKER'],
    },
    extraCourseCodes: {
      OIL: ['OIL_TANKER_CARGO_SIMULATOR'],
      CHEMICAL: [] as string[],
      GAS: [] as string[],
    },
    /**
     * UNVERIFIED. Earlier draft said Advanced Fire Fighting is a prerequisite.
     * STCW V/1-1 requires basic tanker training + Basic Training (A-VI/1). Off by default.
     */
    requireAdvancedFireFighting: false,
    /**
     * UNVERIFIED. Earlier draft said OIL_CHEM_TANKER service needs a company cargo
     * certificate naming the grades carried before it counts toward Oil vs Chemical.
     * No DG Shipping source found. When true, a combination-carrier contract counts
     * only for the cargo families listed on it; when false it counts for both.
     */
    requireCargoCertificateForOilChem: true,
    /**
     * Revalidation. VERIFIED. STCW Reg. I/11.3 + Code A-I/11 para 3; Rule 14(3)
     * of the 2014 Rules points to A-I/11. 3 months on tankers in the preceding
     * 5 years, or an approved relevant course.
     */
    revalidation: {
      serviceMonths: 3,
      windowMonths: 60,
      refresherCourseCodes: {
        OIL: ['TANKER_REFRESHER_OIL'],
        CHEMICAL: ['TANKER_REFRESHER_CHEM'],
        GAS: ['TANKER_REFRESHER_GAS'],
      },
    },
  },

  verification: {
    /**
     * DGS Circular 43 of 2025 (01.10.2025) requires RPSL agencies and companies to
     * upload verifiable sea service to the DG Shipping e-Governance system.
     * CORRECTED: the earlier draft cited Circular 31 of 2025, which is about
     * foreign-CoC verification, not CDC/sea-service entries.
     * When false, unverified logs still count but produce a warning.
     */
    countOnlyDgsVerified: false,
  },
};

export type RulesConfig = typeof RULES;
