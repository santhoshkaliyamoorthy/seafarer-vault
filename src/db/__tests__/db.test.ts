/**
 * @jest-environment node
 */
import { checkMasterFgEligibility } from '@/src/engine/seaTimeEngine';
import { DATABASE_VERSION, migrateDbIfNeeded } from '../schema';
import { resetDemoData, seedIfEmpty } from '../seed';
import { DocumentRow, SeaServiceLogRow, toQualifications, toSeaServiceLog } from '../mappers';
import { openTestDb } from '../testing/nodeSqlite';

async function freshDb() {
  const db = openTestDb();
  await migrateDbIfNeeded(db);
  return db;
}

describe('migrations', () => {
  test('creates the four tables and sets user_version', async () => {
    const db = await freshDb();
    const tables = await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name");
    expect(tables.map((t) => t.name)).toEqual(['documents', 'joining_packs', 'sea_service_logs', 'seafarer_profile']);
    const v = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    expect(v?.user_version).toBe(DATABASE_VERSION);
  });

  test('running migrations twice is a no-op', async () => {
    const db = await freshDb();
    await expect(migrateDbIfNeeded(db)).resolves.toBeUndefined();
  });

  test('sea_service_logs has is_dgs_verified defaulting to 0', async () => {
    const db = await freshDb();
    await db.runAsync(
      `INSERT INTO sea_service_logs (id, vessel_name, vessel_type, gross_tonnage, rank, sign_on, sign_off) VALUES ('x', 'MV Test', 'BULK_CARRIER', 30000, 'SECOND_OFFICER', '2025-01-01', '2025-02-01')`,
    );
    const r = await db.getFirstAsync<{ is_dgs_verified: number }>("SELECT is_dgs_verified FROM sea_service_logs WHERE id = 'x'");
    expect(r?.is_dgs_verified).toBe(0);
  });

  test('rejects sign-off before sign-on', async () => {
    const db = await freshDb();
    await expect(
      db.runAsync(
        `INSERT INTO sea_service_logs (id, vessel_name, vessel_type, gross_tonnage, rank, sign_on, sign_off) VALUES ('y', 'MV Test', 'BULK_CARRIER', 30000, 'SECOND_OFFICER', '2025-03-01', '2025-02-01')`,
      ),
    ).rejects.toThrow(/CHECK constraint/);
  });

  test('only one profile row is allowed', async () => {
    const db = await freshDb();
    await db.runAsync(`INSERT INTO seafarer_profile (id, full_name, current_rank) VALUES (1, 'A', 'CHIEF_OFFICER')`);
    await expect(db.runAsync(`INSERT INTO seafarer_profile (id, full_name, current_rank) VALUES (2, 'B', 'CHIEF_OFFICER')`)).rejects.toThrow();
  });
});

describe('seed data', () => {
  test('seeds once, then leaves existing data alone', async () => {
    const db = await freshDb();
    expect(await seedIfEmpty(db)).toBe(true);
    expect(await seedIfEmpty(db)).toBe(false);
    const n = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM sea_service_logs');
    expect(n?.n).toBe(9);
  });

  test('reset restores the demo data', async () => {
    const db = await freshDb();
    await seedIfEmpty(db);
    await db.runAsync(`DELETE FROM sea_service_logs WHERE id = 'ss-01'`);
    await resetDemoData(db);
    const n = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM sea_service_logs');
    expect(n?.n).toBe(9);
  });

  test('demo data flows through the mappers into the engine', async () => {
    const db = await freshDb();
    await seedIfEmpty(db);
    const docs = await db.getAllAsync<DocumentRow>('SELECT * FROM documents');
    const logs = await db.getAllAsync<SeaServiceLogRow>('SELECT * FROM sea_service_logs');
    const q = toQualifications(docs);
    expect(q.cocs.map((c) => c.grade).sort()).toEqual(['CHIEF_MATE_FG', 'SECOND_MATE_FG']);
    const r = checkMasterFgEligibility(q, logs.map(toSeaServiceLog), { asOf: '2026-12-04' });
    expect(r.reductionMonths).toBe(6);
    expect(r.warnings.join(' ')).toMatch(/not yet verified/);
  });
});
