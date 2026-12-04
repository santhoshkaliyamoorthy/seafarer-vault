import { DocumentRow, SeaServiceLogRow, toQualifications, toSeaServiceLog } from '../mappers';

const row = (over: Partial<SeaServiceLogRow> = {}): SeaServiceLogRow => ({
  id: 'a',
  vessel_name: 'MT X',
  imo_number: null,
  vessel_type: 'OIL_CHEM_TANKER',
  gross_tonnage: 29000,
  rank: 'CHIEF_OFFICER',
  company: null,
  sign_on: '2024-01-01',
  sign_off: '2024-03-31',
  is_dgs_verified: 1,
  cargo_families_certified: '["OIL","BOGUS"]',
  loading_ops: null,
  discharge_ops: 4,
  notes: null,
  ...over,
});

const doc = (over: Partial<DocumentRow>): DocumentRow => ({
  id: 'd',
  category: 'OTHER',
  doc_type: null,
  title: 't',
  number: null,
  issuing_authority: null,
  issue_date: '2020-01-01',
  expiry_date: null,
  file_uri: null,
  notes: null,
  ...over,
});

test('maps a sea service row and drops unknown cargo families', () => {
  expect(toSeaServiceLog(row())).toMatchObject({
    signOn: '2024-01-01',
    isDgsVerified: true,
    cargoFamiliesCertified: ['OIL'],
    loadingOps: undefined,
    dischargeOps: 4,
  });
});

test('bad JSON in cargo_families_certified is ignored', () => {
  expect(toSeaServiceLog(row({ cargo_families_certified: 'oil' })).cargoFamiliesCertified).toBeUndefined();
  expect(toSeaServiceLog(row({ is_dgs_verified: 0 })).isDgsVerified).toBe(false);
});

test('builds qualifications from vault documents', () => {
  const q = toQualifications([
    doc({ category: 'COC', doc_type: 'CHIEF_MATE_FG', issue_date: '2022-03-10' }),
    doc({ category: 'COC', doc_type: 'SOMETHING_ELSE' }),
    doc({ category: 'DCE', doc_type: 'BASIC_OIL_CHEM', expiry_date: '2030-01-01' }),
    doc({ category: 'STCW_COURSE', doc_type: 'ADV_OIL_TANKER', issue_date: '2018-03-15' }),
    doc({ category: 'STCW_COURSE', doc_type: 'ADV_CHEM_TANKER', issue_date: null }),
    doc({ category: 'PASSPORT' }),
  ]);
  expect(q.cocs).toEqual([{ grade: 'CHIEF_MATE_FG', issueDate: '2022-03-10' }]);
  expect(q.dces).toEqual([{ type: 'BASIC_OIL_CHEM', issueDate: '2020-01-01', expiryDate: '2030-01-01' }]);
  expect(q.courses).toEqual([{ code: 'ADV_OIL_TANKER', completedOn: '2018-03-15' }]);
});
