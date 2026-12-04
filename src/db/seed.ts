/**
 * Mock data so every tab shows realistic state on first launch.
 * The person and vessels are fictional. Expiry dates are relative to today so
 * the dashboard always has alerts to show.
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import { fromDayNumber, toDayNumber } from '@/src/engine/seaTimeEngine';
import { todayIso } from '@/src/lib/expiry';

const inDays = (n: number) => fromDayNumber(toDayNumber(todayIso()) + n);

type Contract = [id: string, vessel: string, type: string, gt: number, rank: string, on: string, off: string, verified: 0 | 1, cargo?: string[]];

const CONTRACTS: Contract[] = [
  ['ss-01', 'MV Konkan Pride', 'BULK_CARRIER', 38_000, 'THIRD_OFFICER', '2017-08-01', '2018-03-31', 1],
  ['ss-02', 'MT Coromandel Star', 'OIL_TANKER', 62_000, 'SECOND_OFFICER', '2018-06-10', '2019-01-09', 1],
  ['ss-03', 'MV Sahyadri Express', 'CONTAINER', 2_800, 'SECOND_OFFICER', '2019-04-01', '2019-10-31', 1],
  ['ss-04', 'MT Malabar Spirit', 'OIL_CHEM_TANKER', 29_000, 'SECOND_OFFICER', '2020-02-15', '2020-09-14', 1, ['OIL']],
  ['ss-05', 'MV Deccan Trader', 'BULK_CARRIER', 44_000, 'SECOND_OFFICER', '2020-12-01', '2021-06-30', 1],
  ['ss-06', 'MT Coromandel Star', 'OIL_TANKER', 62_000, 'CHIEF_OFFICER', '2022-06-01', '2022-12-15', 1],
  ['ss-07', 'MV Konkan Pride', 'BULK_CARRIER', 38_000, 'CHIEF_OFFICER', '2023-04-10', '2023-11-09', 1],
  ['ss-08', 'MT Malabar Spirit', 'OIL_CHEM_TANKER', 29_000, 'CHIEF_OFFICER', '2024-05-01', '2024-10-31', 1, ['OIL', 'CHEMICAL']],
  ['ss-09', 'MV Narmada Bulk', 'BULK_CARRIER', 41_000, 'CHIEF_OFFICER', '2025-03-01', '2025-08-20', 0],
];

type Doc = [id: string, category: string, docType: string | null, title: string, number: string | null, authority: string, issue: string | null, expiry: string | null];

function documents(): Doc[] {
  return [
    ['doc-coc-2m', 'COC', 'SECOND_MATE_FG', 'CoC Second Mate (FG)', 'MUM/2M/2017/0412', 'DG Shipping', '2017-06-15', '2022-06-14'],
    ['doc-coc-cm', 'COC', 'CHIEF_MATE_FG', 'CoC Chief Mate (FG)', 'MUM/CM/2022/0188', 'DG Shipping', '2022-03-10', inDays(95)],
    ['doc-cdc', 'CDC', null, 'Continuous Discharge Certificate', 'MUM 123456', 'DG Shipping', '2016-11-02', inDays(820)],
    ['doc-passport', 'PASSPORT', null, 'Passport', 'Z1234567', 'Govt. of India', '2019-05-20', inDays(150)],
    ['doc-medical', 'MEDICAL', null, 'Medical fitness (DG approved)', 'MED-24-7781', 'DG approved doctor', inDays(-345), inDays(20)],
    ['doc-visa', 'VISA', null, 'US C1/D visa', 'C1D-88231', 'US Consulate Mumbai', inDays(-1800), inDays(-10)],
    ['doc-dce-basic', 'DCE', 'BASIC_OIL_CHEM', 'DCE Oil & Chemical (Basic)', 'DCE-B-55012', 'DG Shipping', '2018-02-01', inDays(400)],
    ['doc-dce-adv-oil', 'DCE', 'ADVANCED_OIL', 'DCE Oil (Advanced)', 'DCE-A-31877', 'DG Shipping', '2018-04-02', inDays(60)],
    ['doc-crs-adv-oil', 'STCW_COURSE', 'ADV_OIL_TANKER', 'Advanced Oil Tanker Cargo Operations', 'AOT-1182', 'Approved MTI', '2018-03-15', null],
    ['doc-crs-sim', 'STCW_COURSE', 'OIL_TANKER_CARGO_SIMULATOR', 'Liquid Cargo Handling Simulator (Oil)', 'LCHS-0913', 'Approved MTI', '2018-03-20', null],
    ['doc-crs-adv-chem', 'STCW_COURSE', 'ADV_CHEM_TANKER', 'Advanced Chemical Tanker Cargo Operations', 'ACT-2207', 'Approved MTI', '2021-08-10', null],
    ['doc-crs-pst', 'STCW_COURSE', 'PST_REFRESHER', 'Basic Safety Training refresher', 'BST-R-6620', 'Approved MTI', inDays(-1750), inDays(75)],
  ];
}

export async function seedIfEmpty(db: SQLiteDatabase): Promise<boolean> {
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM seafarer_profile');
  if ((row?.n ?? 0) > 0) return false;
  await insertDemoData(db);
  return true;
}

export async function resetDemoData(db: SQLiteDatabase): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.execAsync('DELETE FROM joining_packs; DELETE FROM sea_service_logs; DELETE FROM documents; DELETE FROM seafarer_profile;');
  });
  await insertDemoData(db);
}

async function insertDemoData(db: SQLiteDatabase): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO seafarer_profile (id, full_name, indos_no, cdc_no, nationality, date_of_birth, current_rank, duration_method)
       VALUES (1, ?, ?, ?, 'IN', ?, 'CHIEF_OFFICER', 'CALENDAR')`,
      'Arjun Menon (demo)',
      '15ZL0001',
      'MUM 123456',
      '1992-09-18',
    );

    for (const [id, category, docType, title, number, authority, issue, expiry] of documents()) {
      await db.runAsync(
        `INSERT INTO documents (id, category, doc_type, title, number, issuing_authority, issue_date, expiry_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        id, category, docType, title, number, authority, issue, expiry,
      );
    }

    for (const [id, vessel, type, gt, rank, on, off, verified, cargo] of CONTRACTS) {
      await db.runAsync(
        `INSERT INTO sea_service_logs (id, vessel_name, vessel_type, gross_tonnage, rank, sign_on, sign_off, is_dgs_verified, cargo_families_certified)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id, vessel, type, gt, rank, on, off, verified, cargo ? JSON.stringify(cargo) : null,
      );
    }

    await db.runAsync(
      `INSERT INTO joining_packs (id, title, vessel_name, joining_date, document_ids, status) VALUES (?, ?, ?, ?, ?, 'DRAFT')`,
      'pack-01',
      'Joining pack: MT Coromandel Star',
      'MT Coromandel Star',
      inDays(30),
      JSON.stringify(['doc-passport', 'doc-cdc', 'doc-coc-cm', 'doc-medical', 'doc-dce-adv-oil']),
    );
  });
}
