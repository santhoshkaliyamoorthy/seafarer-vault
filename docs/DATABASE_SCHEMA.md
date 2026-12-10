# Database schema

Engine: SQLite through expo-sqlite, encrypted with SQLCipher (ADR-2). The schema version is held in `PRAGMA user_version`. Migrations live in `src/data/migrations/` and are append-only.

Conventions:
- Dates are `TEXT 'YYYY-MM-DD'` (calendar dates, no time zone). Timestamps are `TEXT` ISO-8601 UTC.
- IDs are `TEXT` UUID v4. Booleans are `INTEGER 0/1` with a CHECK.
- `PRAGMA foreign_keys = ON` on every connection.
- All multi-row writes run inside `withTransactionAsync`.
- Sensitive values (document numbers, names) are never written to `audit_events` or to logs.

| Version | Content | Status |
|---|---|---|
| v1 | Prototype: seafarer_profile, documents, sea_service_logs, joining_packs | Shipped in the prototype only (demo data) |
| v2 | Normalised schema below. Drops the v1 tables, because they held demo data only. | Phase 2 |

## v2 tables

### Profile and settings
| Table | Key columns | Notes |
|---|---|---|
| `user_profiles` | id (=1), full_name, nationality, department, current_rank, target_rank, administration, coc_grade, coc_number, indos_number, preferred_currency, preferred_language, onboarding_completed_at | Single row. All fields except id are optional, so onboarding can be skipped. |
| `application_settings` | key PK, value | Counting method, lock timeout, reminder offsets, theme |

### Vault
| Table | Key columns | Notes |
|---|---|---|
| `document_categories` | code PK, label, grp, default_validity, is_system | Seeded with the 27 categories in brief §9. Users can add custom ones. |
| `seafarer_documents` | id, category_code FK, doc_type_code, name, number, issuing_authority, issue_date, expiry_date NULL, validity_kind (EXPIRES, NO_EXPIRY, LIFETIME), revalidation_due, refresher_due, status (ACTIVE, ARCHIVED, SUPERSEDED), supersedes_id FK self, notes | Expiry is never filled in automatically. `LIFETIME` covers cases such as a yellow fever certificate valid for life. |
| `document_attachments` | id, document_id FK cascade, kind (FRONT, BACK, PAGE, PDF), page_index, file_path, mime, byte_size, sha256, encrypted | Files are encrypted on disk. sha256 of the plaintext is used for duplicate detection. |
| `certificate_renewals` | id, document_id FK, previous_expiry, new_expiry, renewed_on, notes | Renewal history |

### Sea service
| Table | Key columns | Notes |
|---|---|---|
| `vessels` | id, name, imo_number UNIQUE NULL, flag, vessel_type, gross_tonnage, deadweight, engine_power_kw, propulsion_type | Shared by contracts |
| `sea_service_records` | id, vessel_id FK, cdc_document_id FK NULL, administration, rank, department, sign_on, sign_off NULL, expected_sign_off, trading_area, company, watchkeeping, trb_status, is_dgs_verified, cargo_families_certified, loading_ops, discharge_ops, source (MANUAL, OCR), dedupe_key UNIQUE | `sign_off NULL` means the contract is ongoing. CHECK sign_off >= sign_on. `dedupe_key` = vessel + rank + sign_on. |
| `sea_service_evidence` | id, sea_service_id FK cascade, document_id FK NULL, attachment_id FK NULL, kind | Testimonials, CDC pages, OCR originals |

### Rules and career
| Table | Key columns | Notes |
|---|---|---|
| `rule_versions` | id, pack_code, version, effective_from, last_verified, UNIQUE(pack_code, version) | Snapshot of the shipped rule packs |
| `qualification_rules` | id, rule_version_id FK, rule_code, authority, jurisdiction, source_url, reference, status, payload_json | Read-only copy, kept for audit |
| `career_targets` | id, pathway_code, target_rank, is_active | |
| `eligibility_assessments` | id, pathway_code, rule_version_id FK, as_of, outcome (ELIGIBLE, NOT_YET, VERIFICATION_REQUIRED), result_json, assessed_at | Each result is kept with the rule version that produced it |
| `training_courses` | id, code, name, provider, document_id FK NULL, completed_on, expires_on, planned_start, planned_end, status | Planned courses use estimates entered by the user |

### Renewal, readiness, packs
| Table | Key columns | Notes |
|---|---|---|
| `renewal_plans` | id, document_id FK, target_expiry, joining_date, buffer_days, recommended_start, urgency, computed_json | Recomputed whenever inputs change |
| `renewal_tasks` | id, plan_id FK cascade, kind, title, due_date, duration_days, depends_on_task_id FK self, done_at | Critical-path steps |
| `notifications` | id, entity_type, entity_id, kind, trigger_date, os_notification_id | Lets schedules be rebuilt after edits or a reinstall |
| `joining_checklists` | id, title, employer, vessel_type, joining_date, contract_months, requirements_json | Custom requirements per employer or vessel type |
| `joining_packs` | id, checklist_id FK NULL, title, vessel_name, joining_date, size_target (1MB, 2MB, 5MB, ORIGINAL), watermark_text, include_cover, include_index, output_path, status | |
| `joining_pack_items` | pack_id FK cascade, position, document_id FK, attachment_id FK NULL, PK(pack_id, position) | Ordered pages |

### Commercial and operations
| Table | Key columns | Notes |
|---|---|---|
| `subscription_entitlements` | id, product_id, platform, status, expires_at, last_verified_at, grace_until | Offline grace period |
| `backup_metadata` | id, kind (BACKUP, RESTORE, EXPORT), file_name, byte_size, schema_version, created_at | |
| `audit_events` | id, at, event, entity_type, entity_id, detail_json | No document contents or numbers |

## Indexes
`seafarer_documents(expiry_date)`, `seafarer_documents(category_code)`, `sea_service_records(sign_on)`, `sea_service_records(vessel_id)`, `document_attachments(document_id)`, `document_attachments(sha256)`, `renewal_tasks(due_date)`, `notifications(trigger_date)`.
