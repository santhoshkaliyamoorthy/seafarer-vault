import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { addDocument } from '@/src/data/repositories/documentsRepo';
import { completeOnboarding, getProfile, saveProfile, type ProfileInput } from '@/src/data/repositories/profileRepo';
import type { Department } from '@/src/data/types';
import { ADMINISTRATIONS, COC_GRADES, CURRENCIES, DEPARTMENTS, LANGUAGES, RANKS } from '@/src/domain/profile/options';
import { Button, Card, Text } from '@/src/ui/components';
import { Choices, Field } from '@/src/ui/form';
import { spacing, useTheme } from '@/src/ui/theme';

const STEPS = ['Welcome', 'Your role', 'Certificates', 'Preferences'] as const;

export default function Onboarding() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [p, setP] = useState<ProfileInput>({ preferred_currency: 'INR', preferred_language: 'en' });
  const [cdcNumber, setCdcNumber] = useState('');
  // When editing from Settings, start from the saved profile.
  useEffect(() => {
    getProfile(db).then((saved) => {
      if (!saved) return;
      const { id: _id, onboarding_completed_at: _done, ...rest } = saved;
      setP((x) => ({ ...x, ...rest }));
    });
  }, [db]);

  const set = <K extends keyof ProfileInput>(k: K, v: ProfileInput[K]) => setP((x) => ({ ...x, [k]: v }));

  async function finish() {
    setBusy(true);
    setError(null);
    try {
      await saveProfile(db, p);
      if (cdcNumber.trim()) {
        await addDocument(db, { category_code: 'CDC', name: 'CDC', number: cdcNumber.trim(), validity_kind: 'EXPIRES' });
      }
      await completeOnboarding(db);
      router.replace('/');
    } catch (e) {
      setError(`Could not save your profile. ${e instanceof Error ? e.message : ''} Please try again.`);
      setBusy(false);
    }
  }

  const next = () => (step < STEPS.length - 1 ? setStep(step + 1) : void finish());
  const ranks = p.department ? RANKS[p.department as Department] : [];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }} keyboardShouldPersistTaps="handled">
          <Text muted variant="caption" accessibilityRole="text">
            Step {step + 1} of {STEPS.length}: {STEPS[step]}
          </Text>

          {step === 0 ? (
            <View style={{ gap: spacing.md }}>
              <Text variant="display" accessibilityRole="header">
                SeafarerVault
              </Text>
              <Text variant="bodyLarge">Your sea service. Your certificates. Your career. All in one secure vault.</Text>
              <Card>
                <Text>Everything stays on this phone. You don't need an account, and every question here is optional.</Text>
                <Text muted variant="caption">
                  Eligibility results are advisory and must be confirmed by your issuing administration. SeafarerVault is not
                  approved by or affiliated with DG Shipping, IMO or any administration.
                </Text>
              </Card>
            </View>
          ) : null}

          {step === 1 ? (
            <View style={{ gap: spacing.lg }}>
              <Text variant="title" accessibilityRole="header">
                Your role
              </Text>
              <Field label="Full name" value={p.full_name ?? ''} onChangeText={(v) => set('full_name', v)} autoComplete="name" textContentType="name" />
              <Choices label="Department" options={DEPARTMENTS} value={p.department ?? null} onChange={(v) => setP((x) => ({ ...x, department: v, current_rank: null, target_rank: null }))} />
              {ranks.length > 0 ? (
                <>
                  <Choices label="Current rank" options={ranks} value={p.current_rank} onChange={(v) => set('current_rank', v)} />
                  <Choices label="Target rank" options={ranks} value={p.target_rank} onChange={(v) => set('target_rank', v)} />
                </>
              ) : null}
            </View>
          ) : null}

          {step === 2 ? (
            <View style={{ gap: spacing.lg }}>
              <Text variant="title" accessibilityRole="header">
                Certificates
              </Text>
              <Choices label="Certificate issuing administration" options={ADMINISTRATIONS} value={p.administration} onChange={(v) => set('administration', v)} />
              <Choices label="CoC grade" options={COC_GRADES} value={p.coc_grade} onChange={(v) => set('coc_grade', v)} />
              <Field label="CoC number" value={p.coc_number ?? ''} onChangeText={(v) => set('coc_number', v)} autoCapitalize="characters" autoCorrect={false} />
              <Field label="CDC number" value={cdcNumber} onChangeText={setCdcNumber} autoCapitalize="characters" autoCorrect={false} hint="Saved to your vault. You can add more CDCs and the expiry date later." />
              {p.administration === 'IN_DGS' ? (
                <Field label="INDoS number" value={p.indos_number ?? ''} onChangeText={(v) => set('indos_number', v)} autoCapitalize="characters" autoCorrect={false} />
              ) : null}
            </View>
          ) : null}

          {step === 3 ? (
            <View style={{ gap: spacing.lg }}>
              <Text variant="title" accessibilityRole="header">
                Preferences
              </Text>
              <Field label="Nationality" value={p.nationality ?? ''} onChangeText={(v) => set('nationality', v)} placeholder="e.g. Indian" />
              <Choices label="Preferred currency" options={CURRENCIES} value={p.preferred_currency} onChange={(v) => set('preferred_currency', v)} />
              <Choices label="Preferred language" options={LANGUAGES} value={p.preferred_language} onChange={(v) => set('preferred_language', v)} />
            </View>
          ) : null}

          {error ? (
            <Text style={{ color: colors.danger }} accessibilityRole="alert">
              {error}
            </Text>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <Button label={step === STEPS.length - 1 ? 'Finish' : step === 0 ? 'Get started' : 'Next'} onPress={next} disabled={busy} />
            {step > 0 ? <Button kind="ghost" label="Back" onPress={() => setStep(step - 1)} disabled={busy} /> : null}
            <Button kind="ghost" label="Skip setup, I'll do it later" onPress={() => void finish()} disabled={busy} accessibilityHint="Saves what you've entered and opens the app" />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
