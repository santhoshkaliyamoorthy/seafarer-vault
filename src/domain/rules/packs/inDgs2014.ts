/**
 * India: Merchant Shipping (Standards of Training, Certification and
 * Watch-keeping for Seafarers) Rules, 2014. Values as read from the notified
 * text. See docs/REGULATORY_RULES_REGISTER.md for the review trail.
 */
import type { RulePack } from '../types';

const SRC = 'https://thc.nic.in/Central%20Governmental%20Regulations/Merchant%20Shipping%20(Standards%20of%20Training,%20Certification%20and%20Watch-keeping%20for%20Seafarers)%20Rules,%202014..pdf';
const AUTH = 'Directorate General of Shipping';
const JUR = 'India';
const DECK_OFFICERS = ['CHIEF_OFFICER', 'SECOND_OFFICER', 'THIRD_OFFICER', 'JUNIOR_OFFICER'] as const;
const DECK_ALL = ['MASTER', ...DECK_OFFICERS, 'DECK_CADET', 'SUPERNUMERARY_TRAINEE', 'OS', 'AB', 'BOSUN'] as const;
const ENGINE_OFFICERS = ['CHIEF_ENGINEER', 'SECOND_ENGINEER', 'THIRD_ENGINEER', 'FOURTH_ENGINEER'] as const;
const READ_2026_12_10 = 'Checked against the notified 2014 Rules on 10 Dec 2026 (text read by an automated reader; excerpts matched). Owner review recommended.';

export const IN_DGS_2014: RulePack = {
  code: 'IN_DGS_STCW_2014',
  version: '2026-12-10',
  jurisdiction: JUR,
  title: 'MS (STCW for Seafarers) Rules, 2014',
  effectiveFrom: '2014-01-01',
  lastVerified: '2026-12-10',
  rules: [
    {
      code: 'IN-2M-FG', pathway: 'DECK_2M', title: 'Second Mate (FG), ships of 500 GT or more', target: 'SECOND_MATE_FG',
      authority: AUTH, jurisdiction: JUR, reference: 'Rule 20', sourceUrl: SRC, effectiveFrom: '2014-01-01', lastVerified: '2026-12-10',
      status: 'VERIFIED', verificationNote: READ_2026_12_10,
      routes: [
        { id: 'training', label: 'Approved training programme (training record book)', verified: true, countable: true,
          requirements: [{ id: 'cadet', label: 'Sea service as deck cadet', months: 12, ranks: ['DECK_CADET'] }] },
        { id: 'deck36', label: 'Sea service in the deck department, without an approved programme', verified: false, countable: true,
          requirements: [{ id: 'deck', label: 'Sea service in the deck department', months: 36, ranks: DECK_ALL }] },
      ],
      confirmations: [
        'At least 6 months of bridge watch-keeping under the supervision of the Master or a qualified officer.',
        'The training programme is approved and recorded in your training record book.',
        'You are at least 18 years old.',
        'Required courses, exams and medical fitness.',
      ],
      notApplied: [],
    },
    {
      code: 'IN-CM-FG-3000', pathway: 'DECK_CM', title: 'Chief Mate (FG), ships of 3000 GT or more', target: 'CHIEF_MATE_FG', prerequisiteCoc: 'SECOND_MATE_FG',
      authority: AUTH, jurisdiction: JUR, reference: 'Rule 21(2)', sourceUrl: SRC, effectiveFrom: '2014-01-01', lastVerified: '2026-12-04',
      status: 'VERIFIED', verificationNote: 'Checked against the notified 2014 Rules on 4 Dec 2026.',
      routes: [], confirmations: ['Required courses, exams and medical fitness.'], notApplied: [], builtin: 'CHIEF_MATE_FG',
    },
    {
      code: 'IN-MASTER-FG-3000', pathway: 'DECK_MASTER', title: 'Master (FG), ships of 3000 GT or more', target: 'MASTER_FG', prerequisiteCoc: 'CHIEF_MATE_FG',
      authority: AUTH, jurisdiction: JUR, reference: 'Rule 22(2)', sourceUrl: SRC, effectiveFrom: '2014-01-01', lastVerified: '2026-12-04',
      status: 'VERIFIED', verificationNote: 'Checked against the notified 2014 Rules on 4 Dec 2026.',
      routes: [], confirmations: ['Required courses, exams and medical fitness.'], notApplied: [], builtin: 'MASTER_FG',
    },
    {
      code: 'IN-MEO-IV', pathway: 'ENGINE_IV', title: 'MEO Class IV (OICEW), ships of 750 kW or more', target: 'MEO_CLASS_IV',
      authority: AUTH, jurisdiction: JUR, reference: 'Rule 35', sourceUrl: SRC, effectiveFrom: '2014-01-01', lastVerified: '2026-12-10',
      status: 'VERIFIED', verificationNote: READ_2026_12_10,
      routes: [
        { id: 'training', label: '12 months of workshop skill training and sea service combined, in an approved programme', verified: true, countable: false,
          requirements: [{ id: 'cadet', label: 'Sea service as engine cadet', months: 12, ranks: ['ENGINE_CADET'] }] },
        { id: 'combined36', label: '36 months of workshop training and sea service combined, at least 30 in the engine department', verified: true, countable: false,
          requirements: [{ id: 'engine', label: 'Sea service in the engine department', months: 30, ranks: ['ENGINE_CADET', 'JUNIOR_ENGINEER', 'WIPER', 'OILER', 'FITTER'] }] },
      ],
      confirmations: [
        'At least 6 months of engine-room watch-keeping under the Chief Engineer or a qualified engineer officer.',
        'How much of your time counts as workshop training. The app cannot count workshop time.',
        'Required courses, exams and medical fitness.',
      ],
      notApplied: [],
    },
    {
      code: 'IN-MEO-II', pathway: 'ENGINE_II', title: 'MEO Class II (Second Engineer), ships of 3000 kW or more', target: 'MEO_CLASS_II', prerequisiteCoc: 'MEO_CLASS_IV',
      authority: AUTH, jurisdiction: JUR, reference: 'Rule 36', sourceUrl: SRC, effectiveFrom: '2014-01-01', lastVerified: '2026-12-10',
      status: 'VERIFIED', verificationNote: READ_2026_12_10,
      routes: [
        { id: 'officer', label: 'Service as a qualified engineer officer', verified: true, countable: true,
          requirements: [{ id: 'qeo', label: 'As engineer officer on ships of 750 kW or more, after your Class IV', months: 12, ranks: ENGINE_OFFICERS, minKw: 750, sinceCoc: 'MEO_CLASS_IV' }] },
      ],
      confirmations: ['Required courses, exams and medical fitness.'],
      notApplied: [],
    },
    {
      code: 'IN-MEO-I', pathway: 'ENGINE_I', title: 'MEO Class I (Chief Engineer), ships of 3000 kW or more', target: 'MEO_CLASS_I', prerequisiteCoc: 'MEO_CLASS_II',
      authority: AUTH, jurisdiction: JUR, reference: 'Rule 37', sourceUrl: SRC, effectiveFrom: '2014-01-01', lastVerified: '2026-12-10',
      status: 'VERIFIED', verificationNote: READ_2026_12_10,
      routes: [
        { id: 'oicew', label: 'Service as engineer officer in charge of a watch', verified: true, countable: true,
          requirements: [
            { id: 'oicew36', label: 'As engineer officer on ships of 750 kW or more, after your Class IV', months: 36, ranks: ENGINE_OFFICERS, minKw: 750, sinceCoc: 'MEO_CLASS_IV' },
            { id: 'classII12', label: 'Of which after your Class II', months: 12, ranks: ENGINE_OFFICERS, minKw: 750, sinceCoc: 'MEO_CLASS_II' },
          ] },
      ],
      confirmations: ['Required courses, exams and medical fitness.'],
      notApplied: ['The reduction from 36 to 30 months for service as Second Engineer on ships of 3000 kW or more could not be confirmed word for word, so it is not applied. Ask your MMD if it applies to you.'],
    },
    {
      code: 'IN-ETO', pathway: 'ETO', title: 'Electro-technical Officer, ships of 750 kW or more', target: 'ETO_COC',
      authority: AUTH, jurisdiction: JUR, reference: 'Rule 48', sourceUrl: SRC, effectiveFrom: '2014-01-01', lastVerified: '2026-12-10',
      status: 'VERIFIED', verificationNote: READ_2026_12_10,
      routes: [
        { id: 'training', label: '12 months of workshop training and sea service combined, at least 6 at sea in an approved programme', verified: true, countable: false,
          requirements: [{ id: 'trainee', label: 'Sea service as ETO trainee', months: 6, ranks: ['ETO_TRAINEE'] }] },
        { id: 'combined36', label: '36 months of workshop training and sea service combined, at least 30 in the engine department', verified: true, countable: false,
          requirements: [{ id: 'engine', label: 'Sea service in the engine department', months: 30, ranks: ['ETO_TRAINEE', 'ETO', 'JUNIOR_ENGINEER', 'WIPER', 'OILER', 'FITTER'] }] },
      ],
      confirmations: ['How much of your time counts as workshop training. The app cannot count workshop time.', 'You are at least 18 years old.', 'Required courses, exams and medical fitness.'],
      notApplied: [],
    },
    {
      code: 'IN-NWR', pathway: 'RATING_NWR', title: 'Rating forming part of a navigational watch, ships of 500 GT or more', target: 'NWR',
      authority: AUTH, jurisdiction: JUR, reference: 'Rule 33', sourceUrl: SRC, effectiveFrom: '2014-01-01', lastVerified: '2026-12-10',
      status: 'VERIFIED', verificationNote: READ_2026_12_10,
      routes: [
        { id: 'sea15', label: 'Approved sea service', verified: true, countable: true,
          requirements: [{ id: 'deck', label: 'Sea service in the deck department', months: 15, ranks: ['OS', 'AB', 'BOSUN', 'DECK_CADET'] }] },
        { id: 'presea', label: 'Approved pre-sea training plus shorter sea service', verified: false, countable: false, requirements: [] },
      ],
      confirmations: ['The service included navigational watch-keeping under direct supervision.', 'You are at least 18 years old.'],
      notApplied: [],
    },
    {
      code: 'IN-ERWR', pathway: 'RATING_ERWR', title: 'Rating forming part of an engine-room watch, ships of 750 kW or more', target: 'ERWR',
      authority: AUTH, jurisdiction: JUR, reference: 'Rule 46', sourceUrl: SRC, effectiveFrom: '2014-01-01', lastVerified: '2026-12-10',
      status: 'VERIFIED', verificationNote: READ_2026_12_10,
      routes: [
        { id: 'sea15', label: 'Approved sea service', verified: true, countable: true,
          requirements: [{ id: 'engine', label: 'Sea service in the engine department', months: 15, ranks: ['WIPER', 'OILER', 'FITTER', 'ENGINE_CADET'] }] },
        { id: 'presea', label: 'Approved pre-sea or special training plus shorter sea service', verified: false, countable: false, requirements: [] },
      ],
      confirmations: ['The service included engine-room watch-keeping under direct supervision.', 'You are at least 18 years old.'],
      notApplied: [],
    },
    {
      code: 'IN-AB-DECK', pathway: 'RATING_AB_DECK', title: 'Able Seafarer Deck, ships of 500 GT or more', target: 'AB_DECK', prerequisiteCoc: 'NWR',
      authority: AUTH, jurisdiction: JUR, reference: 'Rule 34', sourceUrl: SRC, effectiveFrom: '2014-01-01', lastVerified: null,
      status: 'UNVERIFIED', verificationNote: 'The number of months could not be read word for word from the official text.',
      routes: [], confirmations: [], notApplied: [],
    },
    {
      code: 'IN-AB-ENGINE', pathway: 'RATING_AB_ENGINE', title: 'Able Seafarer Engine, ships of 750 kW or more', target: 'AB_ENGINE', prerequisiteCoc: 'ERWR',
      authority: AUTH, jurisdiction: JUR, reference: 'Rule 47', sourceUrl: SRC, effectiveFrom: '2014-01-01', lastVerified: null,
      status: 'UNVERIFIED', verificationNote: 'The number of months could not be read word for word from the official text.',
      routes: [], confirmations: [], notApplied: [],
    },
  ],
};
