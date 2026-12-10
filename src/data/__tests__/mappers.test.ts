import { toQualifications, toSeaServiceLog } from '../mappers';
import type { SeafarerDocumentRow, SeaServiceWithVessel } from '../types';

const row = (over: Partial<SeaServiceWithVessel> = {}): SeaServiceWithVessel => ({
  id: 'a', vessel_id: 'v', cdc_document_id: null, administration: 'IN_DGS', rank: 'CHIEF_OFFICER', department: 'DECK',
  sign_on: '2024-01-01', sign_off: '2024-03-31', expected_sign_off: null, trading_area: null, company: null, watchkeeping: 1,
  trb_status: null, is_dgs_verified: 1, cargo_families_certified: '["OIL","BOGUS"]', loading_ops: null, discharge_ops: 4,
  source: 'MANUAL', notes: null, vessel_name: 'MT X', imo_number: null, vessel_type: 'OIL_CHEM_TANKER', gross_tonnage: 29000,
  engine_power_kw: null, ...over,
});

const doc = (over: Partial<SeafarerDocumentRow>): SeafarerDocumentRow => ({
  id: 'd', category_code: 'OTHER', doc_type_code: null, name: 't', number: null, issuing_authority: null, issue_date: '2020-01-01',
  expiry_date: null, validity_kind: 'NO_EXPIRY', revalidation_due: null, refresher_due: null, status: 'ACTIVE', supersedes_id: null,
  notes: null, created_at: '', updated_at: '', ...over,
});

test('maps a record and drops unknown cargo families', () => {
  expect(toSeaServiceLog(row(), '2026-12-10')).toMatchObject({
    signOn: '2024-01-01', signOff: '2024-03-31', isDgsVerified: true, cargoFamiliesCertified: ['OIL'], dischargeOps: 4,
  });
});

test('bad JSON and missing tonnage are handled', () => {
  const m = toSeaServiceLog(row({ cargo_families_certified: 'oil', gross_tonnage: null, is_dgs_verified: 0 }), '2026-12-10');
  expect(m.cargoFamiliesCertified).toBeUndefined();
  expect(m.grossTonnage).toBe(0);
  expect(m.isDgsVerified).toBe(false);
});

test('builds qualifications from active vault documents only', () => {
  const q = toQualifications([
    doc({ category_code: 'COC', doc_type_code: 'CHIEF_MATE_FG', issue_date: '2022-03-10' }),
    doc({ category_code: 'COC', doc_type_code: 'MASTER_FG', status: 'ARCHIVED' }),
    doc({ category_code: 'TANKER_BASIC', doc_type_code: 'BASIC_OIL_CHEM', expiry_date: '2030-01-01' }),
    doc({ category_code: 'COP', doc_type_code: 'ADV_OIL_TANKER', issue_date: '2018-03-15' }),
    doc({ category_code: 'COP', doc_type_code: 'ADV_CHEM_TANKER', issue_date: null }),
    doc({ category_code: 'PASSPORT' }),
  ]);
  expect(q.cocs).toEqual([{ grade: 'CHIEF_MATE_FG', issueDate: '2022-03-10' }]);
  expect(q.dces).toEqual([{ type: 'BASIC_OIL_CHEM', issueDate: '2020-01-01', expiryDate: '2030-01-01' }]);
  expect(q.courses).toEqual([{ code: 'ADV_OIL_TANKER', completedOn: '2018-03-15' }]);
});
