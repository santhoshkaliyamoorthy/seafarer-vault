/**
 * Row types (as stored in SQLite) and mappers to engine types.
 * Pure functions, so they are unit tested without a database.
 */
import type { DurationMethod, Rank } from '@/src/engine/rules.config';
import type {
  CocGrade,
  DceType,
  SeafarerQualifications,
  SeaServiceLog,
  TankerFamily,
  VesselType,
} from '@/src/engine/seaTimeEngine';

export type DocumentCategory = 'COC' | 'CDC' | 'PASSPORT' | 'DCE' | 'STCW_COURSE' | 'MEDICAL' | 'VISA' | 'OTHER';

export interface ProfileRow {
  id: 1;
  full_name: string;
  indos_no: string | null;
  cdc_no: string | null;
  nationality: string;
  date_of_birth: string | null;
  current_rank: Rank;
  duration_method: DurationMethod;
}

export interface DocumentRow {
  id: string;
  category: DocumentCategory;
  doc_type: string | null;
  title: string;
  number: string | null;
  issuing_authority: string | null;
  issue_date: string | null;
  expiry_date: string | null;
  file_uri: string | null;
  notes: string | null;
}

export interface SeaServiceLogRow {
  id: string;
  vessel_name: string;
  imo_number: string | null;
  vessel_type: VesselType;
  gross_tonnage: number;
  rank: Rank;
  company: string | null;
  sign_on: string;
  sign_off: string;
  is_dgs_verified: 0 | 1;
  cargo_families_certified: string | null;
  loading_ops: number | null;
  discharge_ops: number | null;
  notes: string | null;
}

export interface JoiningPackRow {
  id: string;
  title: string;
  vessel_name: string | null;
  joining_date: string | null;
  document_ids: string;
  output_file_uri: string | null;
  status: 'DRAFT' | 'READY' | 'SENT';
}

const COC_GRADES: CocGrade[] = ['SECOND_MATE_FG', 'CHIEF_MATE_FG', 'MASTER_FG'];
const DCE_TYPES: DceType[] = ['BASIC_OIL_CHEM', 'BASIC_GAS', 'ADVANCED_OIL', 'ADVANCED_CHEMICAL', 'ADVANCED_GAS'];
const FAMILIES: TankerFamily[] = ['OIL', 'CHEMICAL', 'GAS'];

function parseFamilies(json: string | null): TankerFamily[] | undefined {
  if (!json) return undefined;
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x): x is TankerFamily => FAMILIES.includes(x)) : undefined;
  } catch {
    return undefined;
  }
}

export function toSeaServiceLog(r: SeaServiceLogRow): SeaServiceLog {
  return {
    id: r.id,
    signOn: r.sign_on,
    signOff: r.sign_off,
    rank: r.rank,
    vesselName: r.vessel_name,
    vesselType: r.vessel_type,
    grossTonnage: r.gross_tonnage,
    isDgsVerified: r.is_dgs_verified === 1,
    cargoFamiliesCertified: parseFamilies(r.cargo_families_certified),
    loadingOps: r.loading_ops ?? undefined,
    dischargeOps: r.discharge_ops ?? undefined,
  };
}

/** Builds the engine's qualification view from the documents vault. */
export function toQualifications(docs: DocumentRow[]): SeafarerQualifications {
  const q: Required<SeafarerQualifications> = { cocs: [], dces: [], courses: [] };
  for (const d of docs) {
    if (!d.doc_type || !d.issue_date) continue;
    if (d.category === 'COC' && COC_GRADES.includes(d.doc_type as CocGrade)) {
      q.cocs.push({ grade: d.doc_type as CocGrade, issueDate: d.issue_date });
    } else if (d.category === 'DCE' && DCE_TYPES.includes(d.doc_type as DceType)) {
      q.dces.push({ type: d.doc_type as DceType, issueDate: d.issue_date, expiryDate: d.expiry_date ?? undefined });
    } else if (d.category === 'STCW_COURSE') {
      q.courses.push({ code: d.doc_type, completedOn: d.issue_date });
    }
  }
  return q;
}
