/**
 * Row -> domain mappers. Pure functions, unit tested without a database.
 */
import type {
  CocGrade,
  DceType,
  SeafarerQualifications,
  SeaServiceLog,
  TankerFamily,
} from '@/src/domain/seatime/seaTimeEngine';
import { COC_GRADE_CODES } from '@/src/domain/seatime/seaTimeEngine';

import type { SeafarerDocumentRow, SeaServiceWithVessel } from './types';

const COC_GRADES: readonly CocGrade[] = COC_GRADE_CODES;
const DCE_TYPES: DceType[] = ['BASIC_OIL_CHEM', 'BASIC_GAS', 'ADVANCED_OIL', 'ADVANCED_CHEMICAL', 'ADVANCED_GAS'];
const FAMILIES: TankerFamily[] = ['OIL', 'CHEMICAL', 'GAS'];

export function parseFamilies(json: string | null): TankerFamily[] | undefined {
  if (!json) return undefined;
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x): x is TankerFamily => FAMILIES.includes(x)) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Maps a stored record to the engine's input. An ongoing contract (no sign-off)
 * is counted up to `asOf`, but never beyond its sign-on date.
 */
export function toSeaServiceLog(r: SeaServiceWithVessel, asOf: string): SeaServiceLog {
  const signOff = r.sign_off ?? (asOf >= r.sign_on ? asOf : r.sign_on);
  return {
    id: r.id,
    signOn: r.sign_on,
    signOff,
    rank: r.rank,
    vesselName: r.vessel_name,
    vesselType: r.vessel_type,
    grossTonnage: r.gross_tonnage ?? 0,
    enginePowerKw: r.engine_power_kw ?? undefined,
    isDgsVerified: r.is_dgs_verified === 1,
    cargoFamiliesCertified: parseFamilies(r.cargo_families_certified),
    loadingOps: r.loading_ops ?? undefined,
    dischargeOps: r.discharge_ops ?? undefined,
  };
}

/**
 * Builds the engine's view of the vault. Only ACTIVE documents with an issue
 * date count. CoC and DCE types come from doc_type_code. Any other coded
 * document counts as a completed course.
 */
export function toQualifications(docs: SeafarerDocumentRow[]): SeafarerQualifications {
  const q: Required<SeafarerQualifications> = { cocs: [], dces: [], courses: [] };
  for (const d of docs) {
    if (d.status !== 'ACTIVE' || !d.doc_type_code || !d.issue_date) continue;
    if (COC_GRADES.includes(d.doc_type_code as CocGrade)) {
      q.cocs.push({ grade: d.doc_type_code as CocGrade, issueDate: d.issue_date });
    } else if (DCE_TYPES.includes(d.doc_type_code as DceType)) {
      q.dces.push({ type: d.doc_type_code as DceType, issueDate: d.issue_date, expiryDate: d.expiry_date ?? undefined });
    } else {
      q.courses.push({ code: d.doc_type_code, completedOn: d.issue_date });
    }
  }
  return q;
}
