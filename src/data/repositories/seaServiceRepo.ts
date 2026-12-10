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
