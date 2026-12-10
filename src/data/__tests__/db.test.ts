/**
 * @jest-environment node
 *
 * Runs the real migrations and repositories against SQLite (node:sqlite).
 */
import { checkMasterFgEligibility } from '@/src/domain/seatime/seaTimeEngine';
import { DOCUMENT_CATEGORIES } from '@/src/domain/vault/categories';

import { toQualifications, toSeaServiceLog } from '../mappers';
import { V1 } from '../migrations/v1';
import { addDocument, archiveDocument, isRealDate, listDocuments } from '../repositories/documentsRepo';
import { completeOnboarding, getProfile, saveProfile } from '../repositories/profileRepo';
import {
  addSeaService,
  DuplicateServiceError,
  getSeaService,
  listSeaService,
  updateSeaService,
  validateService,
  type SeaServiceInput,
  type VesselInput,
} from '../repositories/seaServiceRepo';
import { DEFAULT_SETTINGS, getSettings, setSetting } from '../repositories/settingsRepo';
import { DATABASE_VERSION, migrateDbIfNeeded } from '../schema';
import { loadSampleData, wipeUserData } from '../seed';
import { openTestDb } from '../testing/nodeSqlite';

const V2_TABLES = [
  'application_settings', 'audit_events', 'backup_metadata', 'career_targets', 'certificate_renewals', 'document_attachments',
  'document_categories', 'eligibility_assessments', 'joining_checklists', 'joining_pack_items', 'joining_packs', 'notifications',
  'qualification_rules', 'renewal_plans', 'renewal_tasks', 'rule_versions', 'sea_service_evidence', 'sea_service_records',
  'seafarer_documents', 'subscription_entitlements', 'training_courses', 'user_profiles', 'vessels',
];

async function freshDb() {
  const db = openTestDb();
  await migrateDbIfNeeded(db);
  return db;
}

const vessel = (over: Partial<VesselInput> = {}): VesselInput => ({
  name: 'MV Test', imo_number: '9123456', flag: 'IN', vessel_type: 'BULK_CARRIER', gross_tonnage: 40_000,
  deadweight: null, engine_power_kw: null, propulsion_type: null, ...over,
});
const service = (over: Partial<SeaServiceInput> = {}): SeaServiceInput => ({
  cdc_document_id: null, administration: 'IN_DGS', rank: 'SECOND_OFFICER', department: 'DECK', sign_on: '2024-01-01',
  sign_off: '2024-06-30', expected_sign_off: null, trading_area: null, company: null, watchkeeping: 1, trb_status: null,
  is_dgs_verified: 1, cargo_families_certified: null, loading_ops: null, discharge_ops: null, notes: null, ...over,
});

describe('migrations', () => {
  test('fresh install creates the v2 tables and seeds 27 categories', async () => {
    const db = await freshDb();
    const tables = await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name");
    expect(tables.map((t) => t.name)).toEqual(V2_TABLES);
    expect((await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version).toBe(DATABASE_VERSION);
    const n = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM document_categories WHERE is_system = 1');
    expect(n?.n).toBe(27);
    expect(DOCUMENT_CATEGORIES).toHaveLength(27);
  });

  test('upgrades a v1 prototype database to v2', async () => {
    const db = openTestDb();
    await db.execAsync(V1);
    await db.execAsync('PRAGMA user_version = 1');
    await db.runAsync("INSERT INTO seafarer_profile (id, full_name, current_rank) VALUES (1, 'Old', 'CHIEF_OFFICER')");
    await migrateDbIfNeeded(db);
    const tables = await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name");
    expect(tables.map((t) => t.name)).toEqual(V2_TABLES);
  });

  test('running migrations again is a no-op', async () => {
    const db = await freshDb();
    await expect(migrateDbIfNeeded(db)).resolves.toBeUndefined();
  });

  test('foreign keys are enforced', async () => {
    const db = await freshDb();
    await expect(
      db.runAsync("INSERT INTO seafarer_documents (id, category_code, name, validity_kind) VALUES ('x', 'NOPE', 'n', 'NO_EXPIRY')"),
    ).rejects.toThrow(/FOREIGN KEY/);
  });

  test('a lifetime or no-expiry document cannot carry an expiry date', async () => {
    const db = await freshDb();
    await expect(
      db.runAsync(
        "INSERT INTO seafarer_documents (id, category_code, name, validity_kind, expiry_date) VALUES ('y', 'YELLOW_FEVER', 'YF', 'LIFETIME', '2030-01-01')",
      ),
    ).rejects.toThrow(/CHECK constraint/);
  });

  test('expiry before issue is rejected', async () => {
    const db = await freshDb();
    await expect(
      addDocument(db, { category_code: 'PASSPORT', name: 'P', validity_kind: 'EXPIRES', issue_date: '2025-01-01', expiry_date: '2024-01-01' }),
    ).rejects.toThrow(/before the issue date/);
    // The database enforces it too, if a caller skips validation.
    await expect(
      db.runAsync("INSERT INTO seafarer_documents (id, category_code, name, validity_kind, issue_date, expiry_date) VALUES ('z', 'PASSPORT', 'P', 'EXPIRES', '2025-01-01', '2024-01-01')"),
    ).rejects.toThrow(/CHECK constraint/);
  });

  test('IMO numbers must be 7 digits', async () => {
    const db = await freshDb();
    await expect(addSeaService(db, vessel({ imo_number: '12AB567' }), service())).rejects.toThrow(/CHECK constraint/);
  });
});

describe('profile and settings', () => {
  test('profile fields are all optional and blanks become NULL', async () => {
    const db = await freshDb();
    expect(await getProfile(db)).toBeNull();
    await saveProfile(db, { full_name: '  A Seafarer ', indos_number: '' });
    const p = await getProfile(db);
    expect(p).toMatchObject({ full_name: 'A Seafarer', indos_number: null, preferred_currency: 'INR', onboarding_completed_at: null });
    await completeOnboarding(db);
    expect((await getProfile(db))?.onboarding_completed_at).toEqual(expect.any(String));
  });

  test('onboarding can be completed with nothing filled in', async () => {
    const db = await freshDb();
    await completeOnboarding(db);
    expect((await getProfile(db))?.onboarding_completed_at).toEqual(expect.any(String));
  });

  test('settings fall back to defaults and round-trip', async () => {
    const db = await freshDb();
    expect(await getSettings(db)).toEqual(DEFAULT_SETTINGS);
    await setSetting(db, 'durationMethod', 'FLAT_30');
    await setSetting(db, 'durationMethod', 'CALENDAR');
    await setSetting(db, 'reminderOffsets', [30, 7]);
    expect(await getSettings(db)).toMatchObject({ durationMethod: 'CALENDAR', reminderOffsets: [30, 7] });
  });

  test('a corrupt setting value is ignored', async () => {
    const db = await freshDb();
    await db.runAsync("INSERT INTO application_settings (key, value) VALUES ('autoLockSeconds', '{bad')");
    expect((await getSettings(db)).autoLockSeconds).toBe(DEFAULT_SETTINGS.autoLockSeconds);
  });
});

describe('sea service', () => {
  test('a vessel is shared between contracts by IMO number', async () => {
    const db = await freshDb();
    await addSeaService(db, vessel(), service());
    await addSeaService(db, vessel({ name: 'MV Test (renamed)' }), service({ sign_on: '2025-01-01', sign_off: '2025-03-01' }));
    expect((await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM vessels'))?.n).toBe(1);
    expect(await listSeaService(db)).toHaveLength(2);
  });

  test('duplicate contracts are rejected', async () => {
    const db = await freshDb();
    await addSeaService(db, vessel(), service());
    await expect(addSeaService(db, vessel(), service())).rejects.toBeInstanceOf(DuplicateServiceError);
  });

  test('sign-off before sign-on is rejected and nothing is written', async () => {
    const db = await freshDb();
    await expect(addSeaService(db, vessel({ imo_number: '9999999' }), service({ sign_off: '2023-01-01' }))).rejects.toThrow(/CHECK/);
    expect((await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM vessels'))?.n).toBe(0);
  });

  test('an ongoing contract (no sign-off) is counted up to the as-of date', async () => {
    const db = await freshDb();
    await addSeaService(db, vessel(), service({ sign_on: '2026-10-01', sign_off: null }));
    const [row] = await listSeaService(db);
    expect(toSeaServiceLog(row, '2026-12-10')).toMatchObject({ signOn: '2026-10-01', signOff: '2026-12-10' });
    expect(toSeaServiceLog(row, '2026-09-01').signOff).toBe('2026-10-01');
  });
});

describe('documents', () => {
  test('archived documents are hidden by default', async () => {
    const db = await freshDb();
    const id = await addDocument(db, { category_code: 'PASSPORT', name: 'Passport', validity_kind: 'EXPIRES', expiry_date: '2030-01-01' });
    await addDocument(db, { category_code: 'INDOS', name: 'INDoS', validity_kind: 'NO_EXPIRY', expiry_date: '2030-01-01' });
    await archiveDocument(db, id);
    const active = await listDocuments(db);
    expect(active.map((d) => d.name)).toEqual(['INDoS']);
    expect(active[0].expiry_date).toBeNull();
    expect(await listDocuments(db, { includeArchived: true })).toHaveLength(2);
  });
});

describe('sample data', () => {
  test('loads, flows into the engine, and wipes cleanly', async () => {
    const db = await freshDb();
    await loadSampleData(db);
    const docs = await listDocuments(db);
    const rows = await listSeaService(db);
    expect(rows).toHaveLength(9);
    expect((await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM vessels'))?.n).toBe(6);
    const r = checkMasterFgEligibility(toQualifications(docs), rows.map((x) => toSeaServiceLog(x, '2026-12-10')), { asOf: '2026-12-10' });
    expect(r.reductionMonths).toBe(6);
    expect(r.warnings.join(' ')).toMatch(/not yet verified/);

    await wipeUserData(db);
    expect(await listSeaService(db)).toHaveLength(0);
    expect(await getProfile(db)).toBeNull();
    expect((await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM document_categories'))?.n).toBe(27);
  });
});

describe('editing sea service', () => {
  test('update moves a contract to the corrected vessel and keeps duplicate protection', async () => {
    const db = await freshDb();
    const id = await addSeaService(db, vessel({ imo_number: '1111111', name: 'MV Wrong' }), service());
    await updateSeaService(db, id, vessel({ imo_number: '2222222', name: 'MV Right', engine_power_kw: 9000 }), service({ sign_off: null, expected_sign_off: '2025-02-01' }));
    expect(await getSeaService(db, id)).toMatchObject({ vessel_name: 'MV Right', imo_number: '2222222', sign_off: null, engine_power_kw: 9000 });

    const other = await addSeaService(db, vessel({ imo_number: '3333333' }), service({ sign_on: '2025-05-01', sign_off: '2025-06-01' }));
    await expect(updateSeaService(db, other, vessel({ imo_number: '2222222', name: 'MV Right' }), service())).rejects.toBeInstanceOf(DuplicateServiceError);

    expect(validateService(vessel({ name: ' ', imo_number: '12', gross_tonnage: -5 }), service({ sign_on: '2025-02-30', sign_off: '2024-01-01' }), isRealDate)).toEqual([
      'Enter the vessel name.',
      'IMO number must be 7 digits.',
      'Gross tonnage must be a positive number.',
      'Sign-on must be a real date (YYYY-MM-DD).',
    ]);
    expect(validateService(vessel(), service({ sign_on: '2025-02-01', sign_off: '2025-01-01' }), isRealDate)).toEqual(['Sign-off is before sign-on.']);
  });
});
