/** Migration v1: prototype schema (demo data only). Kept so old installs upgrade in order. */
export const V1 = `
CREATE TABLE IF NOT EXISTS seafarer_profile (
  id               INTEGER PRIMARY KEY CHECK (id = 1),
  full_name        TEXT NOT NULL,
  indos_no         TEXT,
  cdc_no           TEXT,
  nationality      TEXT NOT NULL DEFAULT 'IN',
  date_of_birth    TEXT,
  current_rank     TEXT NOT NULL,
  duration_method  TEXT NOT NULL DEFAULT 'CALENDAR' CHECK (duration_method IN ('CALENDAR','FLAT_30')),
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS documents (
  id                 TEXT PRIMARY KEY,
  category           TEXT NOT NULL CHECK (category IN ('COC','CDC','PASSPORT','DCE','STCW_COURSE','MEDICAL','VISA','OTHER')),
  -- Engine code for CoCs, DCEs and courses: SECOND_MATE_FG, BASIC_OIL_CHEM, ADV_OIL_TANKER, ...
  doc_type           TEXT,
  title              TEXT NOT NULL,
  number             TEXT,
  issuing_authority  TEXT,
  issue_date         TEXT,
  expiry_date        TEXT,
  file_uri           TEXT,
  notes              TEXT,
  created_at         TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at         TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_documents_expiry ON documents(expiry_date);

CREATE TABLE IF NOT EXISTS sea_service_logs (
  id                        TEXT PRIMARY KEY,
  vessel_name               TEXT NOT NULL,
  imo_number                TEXT,
  vessel_type               TEXT NOT NULL,
  gross_tonnage             INTEGER NOT NULL CHECK (gross_tonnage > 0),
  rank                      TEXT NOT NULL,
  company                   TEXT,
  sign_on                   TEXT NOT NULL,
  sign_off                  TEXT NOT NULL,
  is_dgs_verified           INTEGER NOT NULL DEFAULT 0 CHECK (is_dgs_verified IN (0,1)),
  -- JSON array of 'OIL' | 'CHEMICAL' | 'GAS', from the company cargo certificate.
  cargo_families_certified  TEXT,
  loading_ops               INTEGER,
  discharge_ops             INTEGER,
  notes                     TEXT,
  created_at                TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at                TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (sign_off >= sign_on)
);
CREATE INDEX IF NOT EXISTS idx_sea_service_sign_on ON sea_service_logs(sign_on);

CREATE TABLE IF NOT EXISTS joining_packs (
  id               TEXT PRIMARY KEY,
  title            TEXT NOT NULL,
  vessel_name      TEXT,
  joining_date     TEXT,
  -- JSON array of documents.id, in the order they go into the merged PDF.
  document_ids     TEXT NOT NULL DEFAULT '[]',
  output_file_uri  TEXT,
  status           TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','READY','SENT')),
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
);
`;
