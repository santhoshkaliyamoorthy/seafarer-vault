export type ValidityKind = 'EXPIRES' | 'NO_EXPIRY' | 'LIFETIME';
export type CategoryGroup = 'IDENTITY' | 'COMPETENCY' | 'MEDICAL' | 'TRAINING' | 'ENDORSEMENT' | 'EMPLOYMENT' | 'OTHER';

export interface DocumentCategory {
  code: string;
  label: string;
  group: CategoryGroup;
  /**
   * Hint for the form only. The app never fills in an expiry date by itself
   * (brief §9). LIFETIME is for certificates such as a yellow fever certificate
   * that is valid for life.
   */
  defaultValidity: ValidityKind;
}

/** The 27 system categories from the product brief §9. */
export const DOCUMENT_CATEGORIES: DocumentCategory[] = [
  { code: 'PASSPORT', label: 'Passport', group: 'IDENTITY', defaultValidity: 'EXPIRES' },
  { code: 'CDC', label: 'CDC / Discharge book', group: 'IDENTITY', defaultValidity: 'EXPIRES' },
  { code: 'COC', label: 'Certificate of Competency', group: 'COMPETENCY', defaultValidity: 'EXPIRES' },
  { code: 'COP', label: 'Certificate of Proficiency', group: 'COMPETENCY', defaultValidity: 'EXPIRES' },
  { code: 'GMDSS', label: 'GMDSS', group: 'COMPETENCY', defaultValidity: 'EXPIRES' },
  { code: 'INDOS', label: 'INDoS', group: 'IDENTITY', defaultValidity: 'NO_EXPIRY' },
  { code: 'SID', label: "Seafarer's Identity Document (SID)", group: 'IDENTITY', defaultValidity: 'EXPIRES' },
  { code: 'VISA', label: 'Visa', group: 'IDENTITY', defaultValidity: 'EXPIRES' },
  { code: 'MEDICAL', label: 'Medical fitness certificate', group: 'MEDICAL', defaultValidity: 'EXPIRES' },
  { code: 'YELLOW_FEVER', label: 'Yellow fever vaccination', group: 'MEDICAL', defaultValidity: 'LIFETIME' },
  { code: 'AFF', label: 'Advanced Fire Fighting', group: 'TRAINING', defaultValidity: 'EXPIRES' },
  { code: 'PSCRB', label: 'PSCRB', group: 'TRAINING', defaultValidity: 'EXPIRES' },
  { code: 'BST', label: 'Basic Safety Training', group: 'TRAINING', defaultValidity: 'EXPIRES' },
  { code: 'MFA', label: 'Medical First Aid', group: 'TRAINING', defaultValidity: 'NO_EXPIRY' },
  { code: 'MEDICAL_CARE', label: 'Medical Care', group: 'TRAINING', defaultValidity: 'NO_EXPIRY' },
  { code: 'SECURITY', label: 'Security training', group: 'TRAINING', defaultValidity: 'NO_EXPIRY' },
  { code: 'TANKER_BASIC', label: 'Tanker familiarisation (basic)', group: 'ENDORSEMENT', defaultValidity: 'EXPIRES' },
  { code: 'TANKER_ADVANCED', label: 'Advanced tanker endorsement', group: 'ENDORSEMENT', defaultValidity: 'EXPIRES' },
  { code: 'ECDIS', label: 'ECDIS', group: 'TRAINING', defaultValidity: 'NO_EXPIRY' },
  { code: 'BRM', label: 'Bridge Resource Management', group: 'TRAINING', defaultValidity: 'NO_EXPIRY' },
  { code: 'ERM', label: 'Engine Room Resource Management', group: 'TRAINING', defaultValidity: 'NO_EXPIRY' },
  { code: 'HIGH_VOLTAGE', label: 'High Voltage', group: 'TRAINING', defaultValidity: 'NO_EXPIRY' },
  { code: 'SSO', label: 'Ship Security Officer', group: 'TRAINING', defaultValidity: 'NO_EXPIRY' },
  { code: 'DP', label: 'Dynamic Positioning', group: 'TRAINING', defaultValidity: 'NO_EXPIRY' },
  { code: 'SEA_SERVICE_TESTIMONIAL', label: 'Sea-service testimonial', group: 'EMPLOYMENT', defaultValidity: 'NO_EXPIRY' },
  { code: 'EMPLOYMENT_CONTRACT', label: 'Employment contract', group: 'EMPLOYMENT', defaultValidity: 'EXPIRES' },
  { code: 'OTHER', label: 'Other', group: 'OTHER', defaultValidity: 'NO_EXPIRY' },
];
