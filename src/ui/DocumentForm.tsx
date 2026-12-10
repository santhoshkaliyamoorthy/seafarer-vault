import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { validateDocument, type DocumentInput } from '@/src/data/repositories/documentsRepo';
import { DOCUMENT_CATEGORIES, type ValidityKind } from '@/src/domain/vault/categories';
import { DOC_TYPES } from '@/src/domain/vault/docTypes';

import { Button, Text } from './components';
import { Choices, Field } from './form';
import { spacing, useTheme } from './theme';

const VALIDITY: { value: ValidityKind; label: string }[] = [
  { value: 'EXPIRES', label: 'Has an expiry date' },
  { value: 'NO_EXPIRY', label: 'No expiry date' },
  { value: 'LIFETIME', label: 'Valid for life' },
];

export function DocumentForm({ initial, submitLabel, onSubmit }: { initial?: DocumentInput; submitLabel: string; onSubmit: (d: DocumentInput) => Promise<void> }) {
  const { colors } = useTheme();
  const [d, setD] = useState<DocumentInput>(initial ?? { category_code: '', name: '', validity_kind: 'EXPIRES' });
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof DocumentInput>(k: K, v: DocumentInput[K]) => setD((x) => ({ ...x, [k]: v }));

  function pickCategory(code: string) {
    const cat = DOCUMENT_CATEGORIES.find((c) => c.code === code)!;
    // Suggest the usual validity and a name, but never invent dates (brief §9).
    setD((x) => ({
      ...x,
      category_code: code,
      doc_type_code: x.category_code === code ? x.doc_type_code : null,
      validity_kind: initial ? x.validity_kind : cat.defaultValidity,
      name: x.name || cat.label,
    }));
  }

  async function submit() {
    const errs = [...(d.category_code ? [] : ['Choose a category.']), ...validateDocument(d)];
    setErrors(errs);
    if (errs.length) return;
    setBusy(true);
    try {
      await onSubmit(d);
    } catch (e) {
      setErrors([e instanceof Error ? e.message : String(e)]);
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }} keyboardShouldPersistTaps="handled">
      <Choices label="Category" options={DOCUMENT_CATEGORIES.map((c) => ({ value: c.code, label: c.label }))} value={d.category_code} onChange={pickCategory} />
      {DOC_TYPES[d.category_code] ? (
        <>
          <Choices label="Type" options={DOC_TYPES[d.category_code]} value={d.doc_type_code ?? null} onChange={(v) => set('doc_type_code', v)} />
          <Text muted variant="caption">The type and issue date are used for your career checks.</Text>
        </>
      ) : null}
      <Field label="Document name" value={d.name} onChangeText={(v) => set('name', v)} />
      <Field label="Certificate number" value={d.number ?? ''} onChangeText={(v) => set('number', v)} autoCapitalize="characters" autoCorrect={false} />
      <Field label="Issuing authority" value={d.issuing_authority ?? ''} onChangeText={(v) => set('issuing_authority', v)} />
      <Field label="Issue date" value={d.issue_date ?? ''} onChangeText={(v) => set('issue_date', v)} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" autoCorrect={false} />
      <Choices label="Validity" options={VALIDITY} value={d.validity_kind} onChange={(v) => set('validity_kind', v)} />
      {d.validity_kind === 'EXPIRES' ? (
        <Field label="Expiry date" value={d.expiry_date ?? ''} onChangeText={(v) => set('expiry_date', v)} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" autoCorrect={false} />
      ) : null}
      <Field
        label="Revalidation due (optional)"
        value={d.revalidation_due ?? ''}
        onChangeText={(v) => set('revalidation_due', v)}
        placeholder="YYYY-MM-DD"
        hint="Use this for an administration revalidation, which can differ from the certificate's expiry."
        keyboardType="numbers-and-punctuation"
      />
      <Field
        label="Refresher training due (optional)"
        value={d.refresher_due ?? ''}
        onChangeText={(v) => set('refresher_due', v)}
        placeholder="YYYY-MM-DD"
        keyboardType="numbers-and-punctuation"
      />
      <Field label="Notes" value={d.notes ?? ''} onChangeText={(v) => set('notes', v)} multiline style={{ minHeight: 80 }} />
      {errors.map((e) => (
        <Text key={e} style={{ color: colors.danger }} accessibilityRole="alert">
          {e}
        </Text>
      ))}
      <View style={{ gap: spacing.sm }}>
        <Button label={submitLabel} onPress={submit} disabled={busy} />
      </View>
    </ScrollView>
  );
}
