/**
 * Stores rule packs and eligibility assessments, so a past result can be
 * reproduced against the exact rule version it used (brief §9).
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import type { PathwayResult } from '@/src/domain/rules/evaluate';
import type { RulePack } from '@/src/domain/rules/types';

import { newId } from '../ids';

/** Inserts the pack version and its rules if this version is not stored yet. Idempotent. */
export async function syncRulePack(db: SQLiteDatabase, pack: RulePack): Promise<string> {
  const existing = await db.getFirstAsync<{ id: string }>('SELECT id FROM rule_versions WHERE pack_code = ? AND version = ?', pack.code, pack.version);
  if (existing) return existing.id;
  const id = newId();
  await db.withTransactionAsync(async () => {
    await db.runAsync('INSERT INTO rule_versions (id, pack_code, version, effective_from, last_verified) VALUES (?, ?, ?, ?, ?)',
      id, pack.code, pack.version, pack.effectiveFrom, pack.lastVerified);
    for (const r of pack.rules) {
      await db.runAsync(
        `INSERT INTO qualification_rules (id, rule_version_id, rule_code, authority, jurisdiction, source_url, reference, status, payload_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        newId(), id, r.code, r.authority, r.jurisdiction, r.sourceUrl, r.reference, r.status, JSON.stringify(r),
      );
    }
  });
  return id;
}

export async function recordAssessment(db: SQLiteDatabase, ruleVersionId: string, asOf: string, result: PathwayResult): Promise<string> {
  const id = newId();
  // Only rule codes, outcomes and numbers: no names, vessel names or document numbers.
  const summary = {
    rule: result.rule.code,
    outcome: result.outcome,
    prerequisite: result.prerequisite?.met ?? null,
    routes: result.routes.map((r) => ({ id: r.id, met: r.met, checks: r.checks.map((c) => ({ id: c.id, required: c.required, actual: c.actual })) })),
    checks: result.checks.map((c) => ({ id: c.id, required: c.required, actual: c.actual, met: c.met })),
  };
  await db.runAsync(
    'INSERT INTO eligibility_assessments (id, pathway_code, rule_version_id, as_of, outcome, result_json) VALUES (?, ?, ?, ?, ?, ?)',
    id, result.rule.pathway, ruleVersionId, asOf, result.outcome, JSON.stringify(summary),
  );
  return id;
}

export async function storedRule(db: SQLiteDatabase, ruleVersionId: string, code: string) {
  const row = await db.getFirstAsync<{ payload_json: string }>('SELECT payload_json FROM qualification_rules WHERE rule_version_id = ? AND rule_code = ?', ruleVersionId, code);
  return row ? JSON.parse(row.payload_json) : null;
}
