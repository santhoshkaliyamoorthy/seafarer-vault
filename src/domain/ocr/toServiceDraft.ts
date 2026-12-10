/**
 * Turns an OCR extraction into a pre-filled sea-service form plus per-field
 * review notes. Nothing here saves anything: the user reviews every field and
 * confirms before the record is written (brief §8).
 */
import type { Department } from '@/src/data/types';
import { RANKS } from '@/src/domain/profile/options';
import type { Rank } from '@/src/domain/seatime/rules.config';
import type { SeaServiceInput, VesselInput } from '@/src/data/repositories/seaServiceRepo';

import type { CdcExtraction, Confidence, Extracted } from './cdcExtractor';

export type ReviewField = 'name' | 'imo_number' | 'rank' | 'sign_on' | 'sign_off' | 'gross_tonnage' | 'engine_power_kw';

export interface ServiceDraft {
  vessel: VesselInput;
  service: SeaServiceInput;
  /** One line per field that the scan filled in, or tried to. Shown under the field. */
  notes: Partial<Record<ReviewField, string>>;
  warnings: string[];
  /** How many fields were filled from the scan. */
  filled: number;
}

const CONF_LABEL: Record<Confidence, string> = { HIGH: 'high', MEDIUM: 'medium', LOW: 'low' };

function note<T>(e: Extracted<T>): string | undefined {
  if (e.value !== null && e.confidence) {
    const src = e.source && e.source.length > 80 ? `${e.source.slice(0, 77)}...` : e.source;
    return `From scan, ${CONF_LABEL[e.confidence]} confidence: "${src}". Check against the document.`;
  }
  return e.note ? `${e.note}. Enter it from the document.` : undefined;
}

/** The department whose rank list contains this rank, preferring the user's own. */
export function departmentForRank(rank: string, preferred: Department | null): Department | null {
  if (preferred && RANKS[preferred]?.some((o) => o.value === rank)) return preferred;
  for (const [d, list] of Object.entries(RANKS) as [Department, { value: string }[]][]) {
    if (list.some((o) => o.value === rank)) return d;
  }
  return null;
}

export function toServiceDraft(x: CdcExtraction, base: { vessel: VesselInput; service: SeaServiceInput }): ServiceDraft {
  const notes: ServiceDraft['notes'] = {};
  const vessel = { ...base.vessel };
  const service: SeaServiceInput = { ...base.service, source: 'OCR' };
  let filled = 0;

  const set = <T>(field: ReviewField, e: Extracted<T>, apply: (v: T) => void) => {
    const n = note(e);
    if (n) notes[field] = n;
    if (e.value !== null) {
      apply(e.value);
      filled++;
    }
  };

  set('name', x.vesselName, (v) => (vessel.name = v));
  set('imo_number', x.imoNumber, (v) => (vessel.imo_number = v));
  set('gross_tonnage', x.grossTonnage, (v) => (vessel.gross_tonnage = v));
  set('engine_power_kw', x.enginePowerKw, (v) => (vessel.engine_power_kw = v));
  set('sign_on', x.signOn, (v) => (service.sign_on = v));
  set('sign_off', x.signOff, (v) => (service.sign_off = v));

  // Rank: only a rank the app knows; the department follows the rank.
  const rn = note(x.rank);
  if (rn) notes.rank = rn;
  if (x.rank.value) {
    const dept = departmentForRank(x.rank.value, (base.service.department as Department) ?? null);
    if (dept) {
      service.department = dept;
      service.rank = x.rank.value as Rank;
      filled++;
    } else {
      notes.rank = `The scan read "${x.rank.value}", which is not a rank in the list. Choose it yourself.`;
    }
  }

  return { vessel, service, notes, warnings: x.warnings, filled };
}
