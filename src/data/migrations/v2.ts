/**
 * Migration v2: normalised schema (docs/DATABASE_SCHEMA.md, ADR-3).
 * Drops the prototype v1 tables, which only ever held demo data.
 */
import { DOCUMENT_CATEGORIES } from '../../domain/vault/categories';

const q = (s: string | null) => (s === null ? 'NULL' : `'${s.replace(/'/g, "''")}'`);

const categorySeed = DOCUMENT_CATEGORIES.map(
  (c) => `INSERT INTO document_categories (code, label, grp, default_validity, is_system) VALUES (${q(c.code)}, ${q(c.label)}, ${q(c.group)}, ${q(c.defaultValidity)}, 1);`,
).join('\n');

export const V2 = `
DROP TABLE IF EXISTS joining_packs;
DROP TABLE IF EXISTS sea_service_logs;
DROP TABLE IF EXISTS documents;
DROP TABLE IF EXISTS seafarer_profile;

CREATE TABLE user_profiles (
  id                       INTEGER PRIMARY KEY CHECK (id = 1),
  full_name                TEXT,
  nationality              TEXT,
  department               TEXT CHECK (department IN ('DECK','ENGINE','ETO','DECK_RATING','ENGINE_RATING','CADET_DECK','CADET_ENGINE','OFFSHORE','OTHER')),
  current_rank             TEXT,
  target_rank              TEXT,
  administration           TEXT,
  coc_grade                TEXT,
  coc_number               TEXT,
  indos_number             TEXT,
  preferred_currency       TEXT NOT NULL DEFAULT 'INR',
  preferred_language       TEXT NOT NULL DEFAULT 'en',
  onboarding_completed_at  TEXT,
  created_at               TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at               TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE application_settings (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL
);

CREATE TABLE document_categories (
  code              TEXT PRIMARY KEY,
  label             TEXT NOT NULL,
  grp               TEXT NOT NULL,
  default_validity  TEXT NOT NULL CHECK (default_validity IN ('EXPIRES','NO_EXPIRY','LIFETIME')),
  is_system         INTEGER NOT NULL DEFAULT 0 CHECK (is_system IN (0,1))
);

CREATE TABLE seafarer_documents (
  id                 TEXT PRIMARY KEY,
  category_code      TEXT NOT NULL REFERENCES document_categories(code),
  doc_type_code      TEXT,
  name               TEXT NOT NULL CHECK (length(trim(name)) > 0),
  number             TEXT,
  issuing_authority  TEXT,
  issue_date         TEXT,
  expiry_date        TEXT,
  validity_kind      TEXT NOT NULL CHECK (validity_kind IN ('EXPIRES','NO_EXPIRY','LIFETIME')),
  revalidation_due   TEXT,
  refresher_due      TEXT,
  status             TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','ARCHIVED','SUPERSEDED')),
  supersedes_id      TEXT REFERENCES seafarer_documents(id) ON DELETE SET NULL,
  notes              TEXT,
  created_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK (validity_kind = 'EXPIRES' OR expiry_date IS NULL),
  CHECK (expiry_date IS NULL OR issue_date IS NULL OR expiry_date >= issue_date)
);
CREATE INDEX idx_documents_expiry ON seafarer_documents(expiry_date);
CREATE INDEX idx_documents_category ON seafarer_documents(category_code);

CREATE TABLE document_attachments (
  id           TEXT PRIMARY KEY,
  document_id  TEXT NOT NULL REFERENCES seafarer_documents(id) ON DELETE CASCADE,
  kind         TEXT NOT NULL CHECK (kind IN ('FRONT','BACK','PAGE','PDF')),
  page_index   INTEGER NOT NULL DEFAULT 0,
  file_path    TEXT NOT NULL,
  mime         TEXT NOT NULL,
  byte_size    INTEGER NOT NULL,
  sha256       TEXT NOT NULL,
  encrypted    INTEGER NOT NULL DEFAULT 1 CHECK (encrypted IN (0,1)),
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_attachments_document ON document_attachments(document_id);
CREATE INDEX idx_attachments_sha ON document_attachments(sha256);

CREATE TABLE certificate_renewals (
  id               TEXT PRIMARY KEY,
  document_id      TEXT NOT NULL REFERENCES seafarer_documents(id) ON DELETE CASCADE,
  previous_expiry  TEXT,
  new_expiry       TEXT,
  renewed_on       TEXT NOT NULL,
  notes            TEXT
);

CREATE TABLE vessels (
  id               TEXT PRIMARY KEY,
  name             TEXT NOT NULL,
  imo_number       TEXT UNIQUE CHECK (imo_number IS NULL OR (length(imo_number) = 7 AND imo_number NOT GLOB '*[^0-9]*')),
  flag             TEXT,
  vessel_type      TEXT NOT NULL DEFAULT 'OTHER',
  gross_tonnage    INTEGER CHECK (gross_tonnage IS NULL OR gross_tonnage > 0),
  deadweight       INTEGER CHECK (deadweight IS NULL OR deadweight > 0),
  engine_power_kw  INTEGER CHECK (engine_power_kw IS NULL OR engine_power_kw > 0),
  propulsion_type  TEXT,
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE sea_service_records (
  id                        TEXT PRIMARY KEY,
  vessel_id                 TEXT NOT NULL REFERENCES vessels(id),
  cdc_document_id           TEXT REFERENCES seafarer_documents(id) ON DELETE SET NULL,
  administration            TEXT,
  rank                      TEXT NOT NULL,
  department                TEXT,
  sign_on                   TEXT NOT NULL,
  sign_off                  TEXT,
  expected_sign_off         TEXT,
  trading_area              TEXT,
  company                   TEXT,
  watchkeeping              INTEGER CHECK (watchkeeping IS NULL OR watchkeeping IN (0,1)),
  trb_status                TEXT CHECK (trb_status IS NULL OR trb_status IN ('NOT_APPLICABLE','IN_PROGRESS','COMPLETED')),
  is_dgs_verified           INTEGER NOT NULL DEFAULT 0 CHECK (is_dgs_verified IN (0,1)),
  cargo_families_certified  TEXT,
  loading_ops               INTEGER,
  discharge_ops             INTEGER,
  source                    TEXT NOT NULL DEFAULT 'MANUAL' CHECK (source IN ('MANUAL','OCR')),
  notes                     TEXT,
  created_at                TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at                TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK (sign_off IS NULL OR sign_off >= sign_on),
  UNIQUE (vessel_id, rank, sign_on)
);
CREATE INDEX idx_service_sign_on ON sea_service_records(sign_on);
CREATE INDEX idx_service_vessel ON sea_service_records(vessel_id);

CREATE TABLE sea_service_evidence (
  id              TEXT PRIMARY KEY,
  sea_service_id  TEXT NOT NULL REFERENCES sea_service_records(id) ON DELETE CASCADE,
  document_id     TEXT REFERENCES seafarer_documents(id) ON DELETE SET NULL,
  attachment_id   TEXT REFERENCES document_attachments(id) ON DELETE SET NULL,
  kind            TEXT NOT NULL
);

CREATE TABLE rule_versions (
  id              TEXT PRIMARY KEY,
  pack_code       TEXT NOT NULL,
  version         TEXT NOT NULL,
  effective_from  TEXT,
  last_verified   TEXT,
  UNIQUE (pack_code, version)
);

CREATE TABLE qualification_rules (
  id               TEXT PRIMARY KEY,
  rule_version_id  TEXT NOT NULL REFERENCES rule_versions(id) ON DELETE CASCADE,
  rule_code        TEXT NOT NULL,
  authority        TEXT NOT NULL,
  jurisdiction     TEXT NOT NULL,
  source_url       TEXT,
  reference        TEXT,
  status           TEXT NOT NULL CHECK (status IN ('VERIFIED','UNVERIFIED','SUPERSEDED')),
  payload_json     TEXT NOT NULL,
  UNIQUE (rule_version_id, rule_code)
);

CREATE TABLE career_targets (
  id            TEXT PRIMARY KEY,
  pathway_code  TEXT NOT NULL,
  target_rank   TEXT,
  is_active     INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE eligibility_assessments (
  id               TEXT PRIMARY KEY,
  pathway_code     TEXT NOT NULL,
  rule_version_id  TEXT REFERENCES rule_versions(id),
  as_of            TEXT NOT NULL,
  outcome          TEXT NOT NULL CHECK (outcome IN ('ELIGIBLE','NOT_YET','VERIFICATION_REQUIRED')),
  result_json      TEXT NOT NULL,
  assessed_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE training_courses (
  id             TEXT PRIMARY KEY,
  code           TEXT,
  name           TEXT NOT NULL,
  provider       TEXT,
  document_id    TEXT REFERENCES seafarer_documents(id) ON DELETE SET NULL,
  completed_on   TEXT,
  expires_on     TEXT,
  planned_start  TEXT,
  planned_end    TEXT,
  status         TEXT NOT NULL DEFAULT 'PLANNED' CHECK (status IN ('PLANNED','BOOKED','COMPLETED','CANCELLED'))
);

CREATE TABLE renewal_plans (
  id                 TEXT PRIMARY KEY,
  document_id        TEXT NOT NULL REFERENCES seafarer_documents(id) ON DELETE CASCADE,
  target_expiry      TEXT NOT NULL,
  joining_date       TEXT,
  buffer_days        INTEGER NOT NULL DEFAULT 14,
  recommended_start  TEXT,
  urgency            TEXT,
  computed_json      TEXT,
  updated_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE renewal_tasks (
  id                  TEXT PRIMARY KEY,
  plan_id             TEXT NOT NULL REFERENCES renewal_plans(id) ON DELETE CASCADE,
  kind                TEXT NOT NULL,
  title               TEXT NOT NULL,
  due_date            TEXT,
  duration_days       INTEGER NOT NULL DEFAULT 0,
  depends_on_task_id  TEXT REFERENCES renewal_tasks(id) ON DELETE SET NULL,
  done_at             TEXT
);
CREATE INDEX idx_renewal_tasks_due ON renewal_tasks(due_date);

CREATE TABLE notifications (
  id                  TEXT PRIMARY KEY,
  entity_type         TEXT NOT NULL,
  entity_id           TEXT NOT NULL,
  kind                TEXT NOT NULL,
  trigger_date        TEXT NOT NULL,
  os_notification_id  TEXT
);
CREATE INDEX idx_notifications_trigger ON notifications(trigger_date);

CREATE TABLE joining_checklists (
  id                 TEXT PRIMARY KEY,
  title              TEXT NOT NULL,
  employer           TEXT,
  vessel_type        TEXT,
  joining_date       TEXT,
  contract_months    INTEGER,
  requirements_json  TEXT NOT NULL DEFAULT '[]',
  created_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE joining_packs (
  id              TEXT PRIMARY KEY,
  checklist_id    TEXT REFERENCES joining_checklists(id) ON DELETE SET NULL,
  title           TEXT NOT NULL,
  vessel_name     TEXT,
  joining_date    TEXT,
  size_target     TEXT NOT NULL DEFAULT 'ORIGINAL' CHECK (size_target IN ('1MB','2MB','5MB','ORIGINAL')),
  watermark_text  TEXT,
  include_cover   INTEGER NOT NULL DEFAULT 1,
  include_index   INTEGER NOT NULL DEFAULT 1,
  output_path     TEXT,
  status          TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','READY','SHARED')),
  created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE joining_pack_items (
  pack_id        TEXT NOT NULL REFERENCES joining_packs(id) ON DELETE CASCADE,
  position       INTEGER NOT NULL,
  document_id    TEXT NOT NULL REFERENCES seafarer_documents(id) ON DELETE CASCADE,
  attachment_id  TEXT REFERENCES document_attachments(id) ON DELETE CASCADE,
  PRIMARY KEY (pack_id, position)
);

CREATE TABLE subscription_entitlements (
  id                TEXT PRIMARY KEY,
  product_id        TEXT NOT NULL,
  platform          TEXT NOT NULL,
  status            TEXT NOT NULL,
  expires_at        TEXT,
  last_verified_at  TEXT,
  grace_until       TEXT
);

CREATE TABLE backup_metadata (
  id              TEXT PRIMARY KEY,
  kind            TEXT NOT NULL CHECK (kind IN ('BACKUP','RESTORE','EXPORT')),
  file_name       TEXT,
  byte_size       INTEGER,
  schema_version  INTEGER NOT NULL,
  created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE audit_events (
  id           TEXT PRIMARY KEY,
  at           TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  event        TEXT NOT NULL,
  entity_type  TEXT,
  entity_id    TEXT,
  detail_json  TEXT
);

${categorySeed}
`;
