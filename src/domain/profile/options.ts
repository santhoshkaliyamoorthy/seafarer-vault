import type { Department } from '@/src/data/types';

export interface Option<T extends string = string> {
  value: T;
  label: string;
}

export const DEPARTMENTS: Option<Department>[] = [
  { value: 'DECK', label: 'Deck officer' },
  { value: 'ENGINE', label: 'Marine engineer' },
  { value: 'ETO', label: 'Electro-technical officer' },
  { value: 'DECK_RATING', label: 'Deck rating' },
  { value: 'ENGINE_RATING', label: 'Engine rating' },
  { value: 'CADET_DECK', label: 'Deck cadet' },
  { value: 'CADET_ENGINE', label: 'Engine cadet' },
  { value: 'OFFSHORE', label: 'Offshore' },
  { value: 'OTHER', label: 'Other' },
];

/** Rank labels per department. These are job titles only; they carry no regulatory meaning. */
export const RANKS: Record<Department, Option[]> = {
  DECK: [
    { value: 'THIRD_OFFICER', label: 'Third Officer' },
    { value: 'SECOND_OFFICER', label: 'Second Officer' },
    { value: 'CHIEF_OFFICER', label: 'Chief Officer' },
    { value: 'MASTER', label: 'Master' },
  ],
  ENGINE: [
    { value: 'JUNIOR_ENGINEER', label: 'Junior Engineer' },
    { value: 'FOURTH_ENGINEER', label: 'Fourth Engineer' },
    { value: 'THIRD_ENGINEER', label: 'Third Engineer' },
    { value: 'SECOND_ENGINEER', label: 'Second Engineer' },
    { value: 'CHIEF_ENGINEER', label: 'Chief Engineer' },
  ],
  ETO: [
    { value: 'ETO_TRAINEE', label: 'ETO trainee' },
    { value: 'ETO', label: 'Electro-technical Officer' },
  ],
  DECK_RATING: [
    { value: 'OS', label: 'Ordinary Seaman' },
    { value: 'AB', label: 'Able Seafarer Deck' },
    { value: 'BOSUN', label: 'Bosun' },
  ],
  ENGINE_RATING: [
    { value: 'WIPER', label: 'Wiper' },
    { value: 'OILER', label: 'Oiler / Motorman' },
    { value: 'FITTER', label: 'Fitter' },
  ],
  CADET_DECK: [{ value: 'DECK_CADET', label: 'Deck Cadet' }],
  CADET_ENGINE: [{ value: 'ENGINE_CADET', label: 'Engine Cadet' }],
  OFFSHORE: [
    { value: 'DPO', label: 'DP Operator' },
    { value: 'SDPO', label: 'Senior DP Operator' },
    { value: 'OFFSHORE_OTHER', label: 'Other offshore role' },
  ],
  OTHER: [{ value: 'OTHER', label: 'Other' }],
};

export const ADMINISTRATIONS: Option[] = [
  { value: 'IN_DGS', label: 'India (DG Shipping)' },
  { value: 'OTHER', label: 'Other administration' },
];

export const COC_GRADES: Option[] = [
  { value: 'NONE', label: 'No CoC yet' },
  { value: 'SECOND_MATE_FG', label: 'Second Mate (FG)' },
  { value: 'CHIEF_MATE_FG', label: 'Chief Mate (FG)' },
  { value: 'MASTER_FG', label: 'Master (FG)' },
  { value: 'MEO_CLASS_IV', label: 'MEO Class IV' },
  { value: 'MEO_CLASS_II', label: 'MEO Class II' },
  { value: 'MEO_CLASS_I', label: 'MEO Class I' },
  { value: 'ETO_COC', label: 'ETO CoC' },
  { value: 'OTHER', label: 'Other' },
];

export const CURRENCIES: Option[] = [
  { value: 'INR', label: 'INR ₹' },
  { value: 'USD', label: 'USD $' },
];

/** Only English ships in v1. Other languages are added once their translations are reviewed. */
export const LANGUAGES: Option[] = [{ value: 'en', label: 'English' }];

export function labelOf(options: Option[], value: string | null | undefined): string | undefined {
  return options.find((o) => o.value === value)?.label;
}

export function rankLabel(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  for (const list of Object.values(RANKS)) {
    const hit = list.find((o) => o.value === value);
    if (hit) return hit.label;
  }
  return value;
}
