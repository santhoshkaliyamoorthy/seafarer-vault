/**
 * Synthetic sample data for development and store screenshots. The person,
 * vessels and document numbers are fictional. Real users start empty after
 * onboarding; this is only offered in development builds (Settings).
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import { todayIso } from '@/src/domain/expiry';
import { fromDayNumber, toDayNumber, type VesselType } from '@/src/domain/seatime/seaTimeEngine';
import type { Rank } from '@/src/domain/seatime/rules.config';

import { addDocument, type DocumentInput } from './repositories/documentsRepo';
import { saveProfile } from './repositories/profileRepo';
import { addSeaService } from './repositories/seaServiceRepo';

const inDays = (n: number) => fromDayNumber(toDayNumber(todayIso()) + n);

type C = [vessel: string, imo: string, type: VesselType, gt: number, rank: Rank, on: string, off: string | null, verified: 0 | 1, cargo?: string[]];

const CONTRACTS: C[] = [
  ['MV Konkan Pride', '9000001', 'BULK_CARRIER', 38_000, 'THIRD_OFFICER', '2017-08-01', '2018-03-31', 1],
  ['MT Coromandel Star', '9000002', 'OIL_TANKER', 62_000, 'SECOND_OFFICER', '2018-06-10', '2019-01-09', 1],
  ['MV Sahyadri Express', '9000003', 'CONTAINER', 2_800, 'SECOND_OFFICER', '2019-04-01', '2019-10-31', 1],
  ['MT Malabar Spirit', '9000004', 'OIL_CHEM_TANKER', 29_000, 'SECOND_OFFICER', '2020-02-15', '2020-09-14', 1, ['OIL']],
  ['MV Deccan Trader', '9000005', 'BULK_CARRIER', 44_000, 'SECOND_OFFICER', '2020-12-01', '2021-06-30', 1],
  ['MT Coromandel Star', '9000002', 'OIL_TANKER', 62_000, 'CHIEF_OFFICER', '2022-06-01', '2022-12-15', 1],
  ['MV Konkan Pride', '9000001', 'BULK_CARRIER', 38_000, 'CHIEF_OFFICER', '2023-04-10', '2023-11-09', 1],
  ['MT Malabar Spirit', '9000004', 'OIL_CHEM_TANKER', 29_000, 'CHIEF_OFFICER', '2024-05-01', '2024-10-31', 1, ['OIL', 'CHEMICAL']],
  ['MV Narmada Bulk', '9000006', 'BULK_CARRIER', 41_000, 'CHIEF_OFFICER', '2025-03-01', '2025-08-20', 0],
];

function docs(): DocumentInput[] {
  return [
    { category_code: 'COC', doc_type_code: 'SECOND_MATE_FG', name: 'CoC Second Mate (FG)', number: 'TEST-2M-0001', issuing_authority: 'DG Shipping', issue_date: '2017-06-15', expiry_date: '2022-06-14', validity_kind: 'EXPIRES' },
    { category_code: 'COC', doc_type_code: 'CHIEF_MATE_FG', name: 'CoC Chief Mate (FG)', number: 'TEST-CM-0001', issuing_authority: 'DG Shipping', issue_date: '2022-03-10', expiry_date: inDays(95), validity_kind: 'EXPIRES' },
    { category_code: 'CDC', name: 'CDC', number: 'TEST-CDC-0001', issuing_authority: 'DG Shipping', issue_date: '2016-11-02', expiry_date: inDays(820), validity_kind: 'EXPIRES' },
    { category_code: 'PASSPORT', name: 'Passport', number: 'TEST-PP-0001', issuing_authority: 'Passport Office', issue_date: '2019-05-20', expiry_date: inDays(150), validity_kind: 'EXPIRES' },
    { category_code: 'MEDICAL', name: 'Medical fitness (DG approved)', number: 'TEST-MED-0001', issue_date: inDays(-345), expiry_date: inDays(20), validity_kind: 'EXPIRES' },
    { category_code: 'VISA', name: 'US C1/D visa', number: 'TEST-VISA-0001', issue_date: inDays(-1800), expiry_date: inDays(-10), validity_kind: 'EXPIRES' },
    { category_code: 'YELLOW_FEVER', name: 'Yellow fever vaccination', issue_date: '2016-08-12', validity_kind: 'LIFETIME' },
    { category_code: 'INDOS', name: 'INDoS', number: 'TEST-INDOS-0001', validity_kind: 'NO_EXPIRY' },
    { category_code: 'TANKER_BASIC', doc_type_code: 'BASIC_OIL_CHEM', name: 'Oil & chemical tanker (basic)', issue_date: '2018-02-01', expiry_date: inDays(400), validity_kind: 'EXPIRES' },
    { category_code: 'TANKER_ADVANCED', doc_type_code: 'ADVANCED_OIL', name: 'Oil tanker (advanced)', issue_date: '2018-04-02', expiry_date: inDays(60), validity_kind: 'EXPIRES' },
    { category_code: 'COP', doc_type_code: 'ADV_OIL_TANKER', name: 'Advanced oil tanker cargo operations course', issue_date: '2018-03-15', validity_kind: 'NO_EXPIRY' },
    { category_code: 'COP', doc_type_code: 'OIL_TANKER_CARGO_SIMULATOR', name: 'Liquid cargo handling simulator (oil)', issue_date: '2018-03-20', validity_kind: 'NO_EXPIRY' },
    { category_code: 'BST', name: 'Basic Safety Training (refresher)', issue_date: inDays(-1750), expiry_date: inDays(75), validity_kind: 'EXPIRES' },
  ];
}

export async function loadSampleData(db: SQLiteDatabase): Promise<void> {
  await saveProfile(db, {
    full_name: 'Sample Seafarer (test data)',
    nationality: 'IN',
    department: 'DECK',
    current_rank: 'CHIEF_OFFICER',
    target_rank: 'MASTER',
    administration: 'IN_DGS',
    coc_grade: 'CHIEF_MATE_FG',
    coc_number: 'TEST-CM-0001',
    indos_number: 'TEST-INDOS-0001',
  });
  for (const d of docs()) await addDocument(db, d);
  for (const [name, imo, type, gt, rank, on, off, verified, cargo] of CONTRACTS) {
    await addSeaService(
      db,
      { name, imo_number: imo, flag: null, vessel_type: type, gross_tonnage: gt, deadweight: null, engine_power_kw: null, propulsion_type: null },
      {
        cdc_document_id: null, administration: 'IN_DGS', rank, department: 'DECK', sign_on: on, sign_off: off, expected_sign_off: null,
        trading_area: 'FOREIGN_GOING', company: null, watchkeeping: 1, trb_status: null, is_dgs_verified: verified,
        cargo_families_certified: cargo ? JSON.stringify(cargo) : null, loading_ops: null, discharge_ops: null, notes: null,
      },
    );
  }
}

/** Deletes every user row (keeps system categories and the schema). */
export async function wipeUserData(db: SQLiteDatabase): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      DELETE FROM joining_pack_items; DELETE FROM joining_packs; DELETE FROM joining_checklists;
      DELETE FROM notifications; DELETE FROM renewal_tasks; DELETE FROM renewal_plans;
      DELETE FROM training_courses; DELETE FROM eligibility_assessments; DELETE FROM career_targets;
      DELETE FROM sea_service_evidence; DELETE FROM sea_service_records; DELETE FROM vessels;
      DELETE FROM certificate_renewals; DELETE FROM document_attachments; DELETE FROM seafarer_documents;
      DELETE FROM document_categories WHERE is_system = 0;
      DELETE FROM application_settings; DELETE FROM user_profiles; DELETE FROM backup_metadata; DELETE FROM audit_events;
      DELETE FROM subscription_entitlements;
    `);
  });
}
