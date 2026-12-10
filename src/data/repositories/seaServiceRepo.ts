import type { SQLiteDatabase } from 'expo-sqlite';

import { newId } from '../ids';
import type { SeaServiceRecordRow, SeaServiceWithVessel, VesselRow } from '../types';

export type VesselInput = Omit<VesselRow, 'id'>;
export type SeaServiceInput = Omit<SeaServiceRecordRow, 'id' | 'vessel_id' | 'source'> & { source?: SeaServiceRecordRow['source'] };

export async function listSeaService(db: SQLiteDatabase): Promise<SeaServiceWithVessel[]> {
  return db.getAllAsync<SeaServiceWithVessel>(
    `SELECT s.*, v.name AS vessel_name, v.imo_number, v.vessel_type, v.gross_tonnage, v.engine_power_kw
       FROM sea_service_records s JOIN vessels v ON v.id = s.vessel_id
      ORDER BY s.sign_on DESC`,
  );
}

/** Finds a vessel by IMO number (if given) or by exact name, otherwise creates it. */
export async function upsertVessel(db: SQLiteDatabase, v: VesselInput): Promise<string> {
  const existing = v.imo_number
    ? await db.getFirstAsync<{ id: string }>('SELECT id FROM vessels WHERE imo_number = ?', v.imo_number)
    : await db.getFirstAsync<{ id: string }>('SELECT id FROM vessels WHERE imo_number IS NULL AND name = ?', v.name.trim());
  if (existing) return existing.id;
  const id = newId();
  await db.runAsync(
    `INSERT INTO vessels (id, name, imo_number, flag, vessel_type, gross_tonnage, deadweight, engine_power_kw, propulsion_type)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id, v.name.trim(), v.imo_number, v.flag, v.vessel_type, v.gross_tonnage, v.deadweight, v.engine_power_kw, v.propulsion_type,
  );
  return id;
}

export class DuplicateServiceError extends Error {
  constructor() {
    super('A contract on this vessel, in this rank, with this sign-on date already exists.');
  }
}

export async function addSeaService(db: SQLiteDatabase, vessel: VesselInput, s: SeaServiceInput): Promise<string> {
  const id = newId();
  try {
    await db.withTransactionAsync(async () => {
      const vesselId = await upsertVessel(db, vessel);
      await db.runAsync(
        `INSERT INTO sea_service_records (id, vessel_id, cdc_document_id, administration, rank, department, sign_on, sign_off,
           expected_sign_off, trading_area, company, watchkeeping, trb_status, is_dgs_verified, cargo_families_certified,
           loading_ops, discharge_ops, source, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id, vesselId, s.cdc_document_id, s.administration, s.rank, s.department, s.sign_on, s.sign_off, s.expected_sign_off,
        s.trading_area, s.company, s.watchkeeping, s.trb_status, s.is_dgs_verified, s.cargo_families_certified,
        s.loading_ops, s.discharge_ops, s.source ?? 'MANUAL', s.notes,
      );
    });
  } catch (e) {
    if (String(e).includes('UNIQUE constraint failed: sea_service_records')) throw new DuplicateServiceError();
    throw e;
  }
  return id;
}

export async function deleteSeaService(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM sea_service_records WHERE id = ?', id);
}

export async function getSeaService(db: SQLiteDatabase, id: string): Promise<SeaServiceWithVessel | null> {
  return db.getFirstAsync<SeaServiceWithVessel>(
    `SELECT s.*, v.name AS vessel_name, v.imo_number, v.vessel_type, v.gross_tonnage, v.engine_power_kw, v.flag, v.deadweight, v.propulsion_type
       FROM sea_service_records s JOIN vessels v ON v.id = s.vessel_id WHERE s.id = ?`,
    id,
  );
}

/** Updates a contract; the vessel is re-resolved, so correcting an IMO number moves the contract to the right vessel. */
export async function updateSeaService(db: SQLiteDatabase, id: string, vessel: VesselInput, s: SeaServiceInput): Promise<void> {
  try {
    await db.withTransactionAsync(async () => {
      const vesselId = await upsertVessel(db, vessel);
      await db.runAsync(
        `UPDATE vessels SET flag = COALESCE(?, flag), vessel_type = ?, gross_tonnage = ?, deadweight = ?, engine_power_kw = ?, propulsion_type = ? WHERE id = ?`,
        vessel.flag, vessel.vessel_type, vessel.gross_tonnage, vessel.deadweight, vessel.engine_power_kw, vessel.propulsion_type, vesselId,
      );
      await db.runAsync(
        `UPDATE sea_service_records SET vessel_id = ?, cdc_document_id = ?, administration = ?, rank = ?, department = ?, sign_on = ?, sign_off = ?,
           expected_sign_off = ?, trading_area = ?, company = ?, watchkeeping = ?, trb_status = ?, is_dgs_verified = ?, cargo_families_certified = ?,
           loading_ops = ?, discharge_ops = ?, notes = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
         WHERE id = ?`,
        vesselId, s.cdc_document_id, s.administration, s.rank, s.department, s.sign_on, s.sign_off, s.expected_sign_off, s.trading_area,
        s.company, s.watchkeeping, s.trb_status, s.is_dgs_verified, s.cargo_families_certified, s.loading_ops, s.discharge_ops, s.notes, id,
      );
    });
  } catch (e) {
    if (String(e).includes('UNIQUE constraint failed: sea_service_records')) throw new DuplicateServiceError();
    throw e;
  }
}

/** CDCs and discharge books in the vault, for linking contracts to the book they're recorded in. */
export async function listCdcs(db: SQLiteDatabase): Promise<{ id: string; name: string; number: string | null }[]> {
  return db.getAllAsync("SELECT id, name, number FROM seafarer_documents WHERE category_code = 'CDC' AND status = 'ACTIVE' ORDER BY name");
}

export function validateService(v: VesselInput, s: SeaServiceInput, isRealDate: (d: string) => boolean): string[] {
  const e: string[] = [];
  if (!v.name.trim()) e.push('Enter the vessel name.');
  if (v.imo_number && !/^\d{7}$/.test(v.imo_number)) e.push('IMO number must be 7 digits.');
  for (const [k, n] of [['Gross tonnage', v.gross_tonnage], ['Deadweight', v.deadweight], ['Engine power', v.engine_power_kw]] as const) {
    if (n !== null && (!Number.isFinite(n) || n <= 0)) e.push(`${k} must be a positive number.`);
  }
  if (!s.rank) e.push('Choose the rank served.');
  if (!isRealDate(s.sign_on)) e.push('Sign-on must be a real date (YYYY-MM-DD).');
  if (s.sign_off && !isRealDate(s.sign_off)) e.push('Sign-off must be a real date (YYYY-MM-DD).');
  if (s.expected_sign_off && !isRealDate(s.expected_sign_off)) e.push('Expected sign-off must be a real date (YYYY-MM-DD).');
  if (s.sign_off && isRealDate(s.sign_on) && isRealDate(s.sign_off) && s.sign_off < s.sign_on) e.push('Sign-off is before sign-on.');
  return e;
}
