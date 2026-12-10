/**
 * How each administration counts sea time. Brief §6: do not assume every
 * administration uses the same definition of a month or the same
 * inclusive-date convention. Calendar days are always reported separately.
 */
import type { DurationMethod } from './rules.config';

export interface CountingConvention {
  code: string;
  label: string;
  monthMethod: DurationMethod;
  /** true: sign-on and sign-off days both count. */
  inclusiveEndDate: boolean;
  status: 'VERIFIED' | 'UNVERIFIED';
  source: string;
}

export const CONVENTIONS: CountingConvention[] = [
  {
    code: 'IN_DGS',
    label: 'India (DG Shipping)',
    monthMethod: 'CALENDAR',
    inclusiveEndDate: true,
    status: 'VERIFIED',
    source: 'MS (STCW for Seafarers) Rules 2014, Rule 4(31): calendar month or 30 days made up of periods of less than one month',
  },
  {
    code: 'STCW',
    label: 'STCW definition',
    monthMethod: 'CALENDAR',
    inclusiveEndDate: true,
    status: 'VERIFIED',
    source: 'STCW Reg. I/1 definition of "month"',
  },
  {
    code: 'FLAT_30',
    label: 'Flat 30-day (reference only)',
    monthMethod: 'FLAT_30',
    inclusiveEndDate: true,
    status: 'UNVERIFIED',
    source: 'No administration confirmed to use this; shown for comparison only',
  },
];

export function conventionFor(administration: string | null | undefined): CountingConvention {
  return CONVENTIONS.find((c) => c.code === administration) ?? { ...CONVENTIONS[1], code: administration ?? 'UNKNOWN', label: 'Unconfirmed administration', status: 'UNVERIFIED', source: 'Convention for this administration not verified; STCW definition used as an estimate' };
}
