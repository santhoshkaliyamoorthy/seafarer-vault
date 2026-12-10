/** Row shapes for schema v2 (see docs/DATABASE_SCHEMA.md). */
import type { ValidityKind } from '@/src/domain/vault/categories';
import type { Rank } from '@/src/domain/seatime/rules.config';
import type { VesselType } from '@/src/domain/seatime/seaTimeEngine';

export type Department =
  | 'DECK'
  | 'ENGINE'
  | 'ETO'
  | 'DECK_RATING'
  | 'ENGINE_RATING'
  | 'CADET_DECK'
  | 'CADET_ENGINE'
  | 'OFFSHORE'
  | 'OTHER';

export interface UserProfileRow {
  id: 1;
  full_name: string | null;
  nationality: string | null;
  department: Department | null;
  current_rank: string | null;
  target_rank: string | null;
  administration: string | null;
  coc_grade: string | null;
  coc_number: string | null;
  indos_number: string | null;
  preferred_currency: string;
  preferred_language: string;
  onboarding_completed_at: string | null;
}

export interface SeafarerDocumentRow {
  id: string;
  category_code: string;
  doc_type_code: string | null;
  name: string;
  number: string | null;
  issuing_authority: string | null;
  issue_date: string | null;
  expiry_date: string | null;
  validity_kind: ValidityKind;
  revalidation_due: string | null;
  refresher_due: string | null;
  status: 'ACTIVE' | 'ARCHIVED' | 'SUPERSEDED';
  supersedes_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface VesselRow {
  id: string;
  name: string;
  imo_number: string | null;
  flag: string | null;
  vessel_type: VesselType;
  gross_tonnage: number | null;
  deadweight: number | null;
  engine_power_kw: number | null;
  propulsion_type: string | null;
}

export interface SeaServiceRecordRow {
  id: string;
  vessel_id: string;
  cdc_document_id: string | null;
  administration: string | null;
  rank: Rank;
  department: string | null;
  sign_on: string;
  sign_off: string | null;
  expected_sign_off: string | null;
  trading_area: string | null;
  company: string | null;
  watchkeeping: 0 | 1 | null;
  trb_status: 'NOT_APPLICABLE' | 'IN_PROGRESS' | 'COMPLETED' | null;
  is_dgs_verified: 0 | 1;
  cargo_families_certified: string | null;
  loading_ops: number | null;
  discharge_ops: number | null;
  source: 'MANUAL' | 'OCR';
  notes: string | null;
}

/** A service record joined with its vessel, as the UI and engine consume it. */
export type SeaServiceWithVessel = SeaServiceRecordRow & {
  flag?: string | null;
  deadweight?: number | null;
  propulsion_type?: string | null;
  vessel_name: string;
  imo_number: string | null;
  vessel_type: VesselType;
  gross_tonnage: number | null;
  engine_power_kw: number | null;
};
