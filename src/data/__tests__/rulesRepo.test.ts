/**
 * @jest-environment node
 */
import { evaluatePathway } from '@/src/domain/rules/evaluate';
import { IN_DGS_2014 } from '@/src/domain/rules/packs/inDgs2014';
import { ruleByCode } from '@/src/domain/rules/pathways';

import { recordAssessment, storedRule, syncRulePack } from '../repositories/rulesRepo';
import { migrateDbIfNeeded } from '../schema';
import { openTestDb } from '../testing/nodeSqlite';

describe('rule pack storage', () => {
  test('sync is idempotent and stores every rule with its status', async () => {
    const db = openTestDb();
    await migrateDbIfNeeded(db);
    const a = await syncRulePack(db, IN_DGS_2014);
    const b = await syncRulePack(db, IN_DGS_2014);
    expect(a).toBe(b);
    const rows = await db.getAllAsync<{ rule_code: string; status: string }>('SELECT rule_code, status FROM qualification_rules');
    expect(rows).toHaveLength(IN_DGS_2014.rules.length);
    expect(rows.find((r) => r.rule_code === 'IN-AB-DECK')?.status).toBe('UNVERIFIED');
  });

  test('a new pack version is stored alongside the old one, so past results stay reproducible', async () => {
    const db = openTestDb();
    await migrateDbIfNeeded(db);
    const v1 = await syncRulePack(db, IN_DGS_2014);
    const v2 = await syncRulePack(db, { ...IN_DGS_2014, version: '2027-01-01' });
    expect(v1).not.toBe(v2);
    expect((await storedRule(db, v1, 'IN-MEO-II')).routes[0].requirements[0].months).toBe(12);
  });

  test('an assessment records the rule version and outcome, without personal details', async () => {
    const db = openTestDb();
    await migrateDbIfNeeded(db);
    const v = await syncRulePack(db, IN_DGS_2014);
    const res = evaluatePathway(ruleByCode(IN_DGS_2014, 'IN-NWR'), { cocs: [] }, [
      { id: 'x', rank: 'OS' as never, signOn: '2024-01-01', signOff: '2025-03-31', vesselName: 'TEST SECRET NAME', vesselType: 'BULK_CARRIER', grossTonnage: 1000, isDgsVerified: true },
    ], { asOf: '2026-12-10', method: 'CALENDAR' });
    await recordAssessment(db, v, '2026-12-10', res);
    const row = await db.getFirstAsync<{ outcome: string; result_json: string; rule_version_id: string }>('SELECT * FROM eligibility_assessments');
    expect(row?.outcome).toBe('ELIGIBLE');
    expect(row?.rule_version_id).toBe(v);
    expect(row?.result_json).not.toMatch(/TEST SECRET NAME/);
  });
});
