/**
 * Document types within a category. The type is what the career checks read
 * (e.g. which CoC grade you hold and since when), so it is chosen from a list,
 * never inferred from the document name.
 */
import type { Option } from '@/src/domain/profile/options';

export const DOC_TYPES: Record<string, Option[]> = {
  COC: [
    { value: 'SECOND_MATE_FG', label: 'Second Mate (FG)' },
    { value: 'CHIEF_MATE_FG', label: 'Chief Mate (FG)' },
    { value: 'MASTER_FG', label: 'Master (FG)' },
    { value: 'MEO_CLASS_IV', label: 'MEO Class IV' },
    { value: 'MEO_CLASS_II', label: 'MEO Class II' },
    { value: 'MEO_CLASS_I', label: 'MEO Class I' },
    { value: 'ETO_COC', label: 'ETO' },
  ],
  COP: [
    { value: 'NWR', label: 'Rating, navigational watch' },
    { value: 'AB_DECK', label: 'Able Seafarer Deck' },
    { value: 'ERWR', label: 'Rating, engine-room watch' },
    { value: 'AB_ENGINE', label: 'Able Seafarer Engine' },
    { value: 'ADV_OIL_TANKER', label: 'Advanced oil tanker course' },
    { value: 'ADV_CHEM_TANKER', label: 'Advanced chemical tanker course' },
    { value: 'ADV_GAS_TANKER', label: 'Advanced gas tanker course' },
    { value: 'OIL_TANKER_CARGO_SIMULATOR', label: 'Liquid cargo handling simulator (oil)' },
  ],
  TANKER_BASIC: [
    { value: 'BASIC_OIL_CHEM', label: 'Oil and chemical (basic)' },
    { value: 'BASIC_GAS', label: 'Gas (basic)' },
  ],
  TANKER_ADVANCED: [
    { value: 'ADVANCED_OIL', label: 'Oil (advanced)' },
    { value: 'ADVANCED_CHEMICAL', label: 'Chemical (advanced)' },
    { value: 'ADVANCED_GAS', label: 'Gas (advanced)' },
  ],
};
