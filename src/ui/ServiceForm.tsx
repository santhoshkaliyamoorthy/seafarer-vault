import { useSQLiteContext } from 'expo-sqlite';
import { type ReactNode, useEffect, useState } from 'react';
import { ScrollView } from 'react-native';

import { isRealDate } from '@/src/data/repositories/documentsRepo';
import { listCdcs, validateService, type SeaServiceInput, type VesselInput } from '@/src/data/repositories/seaServiceRepo';
import type { Department } from '@/src/data/types';
import { ADMINISTRATIONS, DEPARTMENTS, RANKS, type Option } from '@/src/domain/profile/options';
import type { ReviewField } from '@/src/domain/ocr/toServiceDraft';
import type { Rank } from '@/src/domain/seatime/rules.config';
import type { VesselType } from '@/src/domain/seatime/seaTimeEngine';

import { Button, Text } from './components';
import { Choices, Field } from './form';
import { spacing, useTheme } from './theme';

export const VESSEL_TYPES: Option<VesselType>[] = [
  { value: 'BULK_CARRIER', label: 'Bulk carrier' },
  { value: 'CONTAINER', label: 'Container' },
  { value: 'GENERAL_CARGO', label: 'General cargo' },
  { value: 'OIL_TANKER', label: 'Oil tanker' },
  { value: 'CHEMICAL_TANKER', label: 'Chemical tanker' },
  { value: 'OIL_CHEM_TANKER', label: 'Oil/chemical tanker' },
  { value: 'GAS_TANKER', label: 'Gas tanker' },
  { value: 'OTHER', label: 'Other' },
];
const PROPULSION: Option[] = ['MOTOR', 'STEAM', 'GAS_TURBINE', 'DIESEL_ELECTRIC', 'OTHER'].map((v) => ({ value: v, label: v.replace('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase()) }));
const TRADING: Option[] = [
  { value: 'FOREIGN_GOING', label: 'Foreign going' },
  { value: 'NEAR_COASTAL', label: 'Near coastal' },
  { value: 'OTHER', label: 'Other' },
];
const YES_NO: Option<'1' | '0'>[] = [
  { value: '1', label: 'Yes' },
  { value: '0', label: 'No' },
];
const TRB: Option[] = [
  { value: 'NOT_APPLICABLE', label: 'Not applicable' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'COMPLETED', label: 'Completed' },
];
const FAMILIES: Option[] = [
  { value: 'OIL', label: 'Oil' },
  { value: 'CHEMICAL', label: 'Chemical' },
  { value: 'GAS', label: 'Gas' },
];

export interface ServiceFormValue {
  vessel: VesselInput;
  service: SeaServiceInput;
}

export function emptyService(department: string | null, administration: string | null): ServiceFormValue {
  return {
    vessel: { name: '', imo_number: null, flag: null, vessel_type: 'BULK_CARRIER', gross_tonnage: null, deadweight: null, engine_power_kw: null, propulsion_type: null },
    service: {
      cdc_document_id: null, administration: administration ?? 'IN_DGS', rank: '' as Rank, department, sign_on: '', sign_off: null,
      expected_sign_off: null, trading_area: 'FOREIGN_GOING', company: null, watchkeeping: null, trb_status: null, is_dgs_verified: 0,
      cargo_families_certified: null, loading_ops: null, discharge_ops: null, notes: null,
    },
  };
}

const num = (t: string) => (t.trim() === '' ? null : Number(t.replace(/[, ]/g, '')));
const str = (t: string) => (t.trim() === '' ? null : t.trim());

export function ServiceForm({
  initial,
  submitLabel,
  onSubmit,
  notes = {},
  header,
}: {
  initial: ServiceFormValue;
  submitLabel: string;
  onSubmit: (v: ServiceFormValue) => Promise<void>;
  /** Per-field review notes, e.g. what a scan read and with what confidence. */
  notes?: Partial<Record<ReviewField, string>>;
  header?: ReactNode;
}) {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [v, setV] = useState(initial.vessel);
  const [s, setS] = useState(initial.service);
  const [cdcs, setCdcs] = useState<Option[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const sv = <K extends keyof VesselInput>(k: K, x: VesselInput[K]) => setV((o) => ({ ...o, [k]: x }));
  const ss = <K extends keyof SeaServiceInput>(k: K, x: SeaServiceInput[K]) => setS((o) => ({ ...o, [k]: x }));

  useEffect(() => {
    listCdcs(db).then((r) => setCdcs([{ value: '', label: 'Not linked' }, ...r.map((c) => ({ value: c.id, label: c.number ? `${c.name} ${c.number}` : c.name }))]));
  }, [db]);

  const dept = (s.department ?? 'DECK') as Department;
  const ranks = RANKS[dept] ?? RANKS.OTHER;
  const tanker = /TANKER/.test(v.vessel_type);
  const families: string[] = s.cargo_families_certified ? JSON.parse(s.cargo_families_certified) : [];

  async function submit() {
    const errs = validateService(v, s, isRealDate);
    setErrors(errs);
    if (errs.length) return;
    setBusy(true);
    try {
      await onSubmit({ vessel: v, service: s });
    } catch (e) {
      setErrors([e instanceof Error ? e.message : String(e)]);
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }} keyboardShouldPersistTaps="handled">
      {header}
      <Text variant="title" accessibilityRole="header">Vessel</Text>
      <Field label="Vessel name" value={v.name} onChangeText={(t) => sv('name', t)} autoCapitalize="characters" hint={notes.name} />
      <Field label="IMO number" value={v.imo_number ?? ''} onChangeText={(t) => sv('imo_number', str(t))} keyboardType="number-pad" maxLength={7} hint={notes.imo_number ?? '7 digits. Contracts on the same IMO share one vessel record.'} />
      <Field label="Flag" value={v.flag ?? ''} onChangeText={(t) => sv('flag', str(t))} />
      <Choices label="Vessel type" options={VESSEL_TYPES} value={v.vessel_type} onChange={(x) => sv('vessel_type', x)} />
      <Field label="Gross tonnage (GT)" value={v.gross_tonnage?.toString() ?? ''} onChangeText={(t) => sv('gross_tonnage', num(t))} keyboardType="number-pad" hint={notes.gross_tonnage} />
      <Field label="Deadweight (DWT)" value={v.deadweight?.toString() ?? ''} onChangeText={(t) => sv('deadweight', num(t))} keyboardType="number-pad" />
      <Field label="Main engine power (kW)" value={v.engine_power_kw?.toString() ?? ''} onChangeText={(t) => sv('engine_power_kw', num(t))} keyboardType="number-pad" hint={notes.engine_power_kw} />
      <Choices label="Propulsion" options={PROPULSION} value={v.propulsion_type} onChange={(x) => sv('propulsion_type', x)} />

      <Text variant="title" accessibilityRole="header">Service</Text>
      <Choices label="Department" options={DEPARTMENTS} value={s.department} onChange={(x) => setS((o) => ({ ...o, department: x, rank: '' as Rank }))} />
      <Choices label="Rank served" options={ranks} value={s.rank} onChange={(x) => ss('rank', x as Rank)} />
      {notes.rank ? <Text muted variant="caption">{notes.rank}</Text> : null}
      <Field label="Sign-on date" value={s.sign_on} onChangeText={(t) => ss('sign_on', t.trim())} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" hint={notes.sign_on} />
      <Field label="Sign-off date" value={s.sign_off ?? ''} onChangeText={(t) => ss('sign_off', str(t))} placeholder="Leave blank if still on board" keyboardType="numbers-and-punctuation" hint={notes.sign_off} />
      {!s.sign_off ? (
        <Field label="Expected sign-off" value={s.expected_sign_off ?? ''} onChangeText={(t) => ss('expected_sign_off', str(t))} placeholder="YYYY-MM-DD (optional)" keyboardType="numbers-and-punctuation" hint="Used to estimate when you become eligible." />
      ) : null}
      <Field label="Shipping company" value={s.company ?? ''} onChangeText={(t) => ss('company', str(t))} />
      <Choices label="Trading area" options={TRADING} value={s.trading_area} onChange={(x) => ss('trading_area', x)} />
      <Choices label="Administration" options={ADMINISTRATIONS} value={s.administration} onChange={(x) => ss('administration', x)} />
      <Choices label="Watchkeeping duties" options={YES_NO} value={s.watchkeeping === null ? null : (String(s.watchkeeping) as '1' | '0')} onChange={(x) => ss('watchkeeping', Number(x) as 0 | 1)} />
      <Choices label="Training record book" options={TRB} value={s.trb_status} onChange={(x) => ss('trb_status', x as SeaServiceInput['trb_status'])} />
      <Choices label="Verified on DG Shipping e-Governance" options={YES_NO} value={String(s.is_dgs_verified) as '1' | '0'} onChange={(x) => ss('is_dgs_verified', Number(x) as 0 | 1)} />
      {cdcs.length > 1 ? <Choices label="Recorded in CDC" options={cdcs} value={s.cdc_document_id ?? ''} onChange={(x) => ss('cdc_document_id', x || null)} /> : null}

      {tanker ? (
        <>
          <Text variant="title" accessibilityRole="header">Tanker details</Text>
          {v.vessel_type === 'OIL_CHEM_TANKER' ? (
            <Choices
              label="Cargo families on the company cargo certificate (tap to toggle)"
              options={FAMILIES}
              value={null}
              onChange={(x) => {
                const next = families.includes(x) ? families.filter((f) => f !== x) : [...families, x];
                ss('cargo_families_certified', next.length ? JSON.stringify(next) : null);
              }}
            />
          ) : null}
          {v.vessel_type === 'OIL_CHEM_TANKER' ? <Text muted>Selected: {families.length ? families.join(', ') : 'none'}</Text> : null}
          <Field label="Loading operations (trainees)" value={s.loading_ops?.toString() ?? ''} onChangeText={(t) => ss('loading_ops', num(t))} keyboardType="number-pad" />
          <Field label="Discharge operations (trainees)" value={s.discharge_ops?.toString() ?? ''} onChangeText={(t) => ss('discharge_ops', num(t))} keyboardType="number-pad" />
        </>
      ) : null}

      <Field label="Notes" value={s.notes ?? ''} onChangeText={(t) => ss('notes', str(t))} multiline style={{ minHeight: 80 }} />
      {errors.map((e) => (
        <Text key={e} style={{ color: colors.danger }} accessibilityRole="alert">{e}</Text>
      ))}
      <Button label={submitLabel} onPress={submit} disabled={busy} />
    </ScrollView>
  );
}
