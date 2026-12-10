import { File, Paths } from 'expo-file-system';
import { router, Stack } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useSQLiteContext } from 'expo-sqlite';
import { useMemo, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';

import { isRealDate } from '@/src/data/repositories/documentsRepo';
import { setSetting } from '@/src/data/repositories/settingsRepo';
import { useAppData } from '@/src/data/useAppData';
import { todayIso } from '@/src/domain/expiry';
import { renewalCalendar } from '@/src/domain/planning/ics';
import { joiningListFor, joiningReadiness, planRenewals, type ReadinessState } from '@/src/domain/planning/renewalPlanner';
import { DOCUMENT_CATEGORIES } from '@/src/domain/vault/categories';
import { Badge, Button, Card, ProgressBar, Screen, Skeleton, styles, Text } from '@/src/ui/components';
import { Choices, Field } from '@/src/ui/form';
import { spacing, useTheme } from '@/src/ui/theme';
import { ProGate } from '@/src/ui/ProGate';

const catLabel = (c: string) => DOCUMENT_CATEGORIES.find((x) => x.code === c)?.label ?? c;
const STATE: Record<ReadinessState, { label: string; tone: 'ok' | 'warn' | 'danger' }> = {
  READY: { label: 'Ready', tone: 'ok' },
  EXPIRES_DURING_CONTRACT: { label: 'Expires on board', tone: 'warn' },
  EXPIRED_BY_JOINING: { label: 'Expired', tone: 'danger' },
  MISSING: { label: 'Missing', tone: 'danger' },
};
const KIND = { EXPIRY: 'expires', REVALIDATION: 'revalidation due', REFRESHER: 'refresher due' } as const;

function PlannerInner() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { data, loading, reload } = useAppData();
  const asOf = todayIso();
  const [joinDraft, setJoinDraft] = useState<string | null>(null);
  const joinDate = joinDraft ?? data.settings.joiningDate ?? '';
  const joining = isRealDate(joinDate) && joinDate >= asOf ? { date: joinDate, contractMonths: data.settings.contractMonths } : null;

  const view = useMemo(() => {
    const docs = data.documents;
    const tasks = planRenewals(docs, { asOf, joining, leadDays: data.settings.leadDays, bufferDays: data.settings.bufferDays });
    const list = data.settings.joiningList ?? joiningListFor(data.profile?.department ?? null);
    const readiness = joining ? joiningReadiness(docs, list, joining) : null;
    return { tasks, readiness };
  }, [data, asOf, joining?.date, joining?.contractMonths]); // eslint-disable-line react-hooks/exhaustive-deps

  async function saveJoining(v: string) {
    setJoinDraft(v);
    if (v === '' || isRealDate(v)) {
      await setSetting(db, 'joiningDate', v || null);
      await reload();
    }
  }

  async function exportCalendar() {
    if (!view.tasks.length) return;
    const file = new File(Paths.cache, 'seafarervault-renewals.ics');
    try {
      file.create({ overwrite: true });
      file.write(renewalCalendar(view.tasks, new Date()));
      await Sharing.shareAsync(file.uri, { mimeType: 'text/calendar', UTI: 'com.apple.ical.ics', dialogTitle: 'Add renewals to your calendar' });
    } catch (e) {
      Alert.alert('Could not export', e instanceof Error ? e.message : String(e));
    } finally {
      if (file.exists) file.delete();
    }
  }

  if (loading) return <Skeleton />;

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Renewals and joining' }} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Card title="Next joining">
          <Field label="Joining date" value={joinDate} onChangeText={(t) => saveJoining(t.trim())} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" />
          <Choices
            label="Contract length"
            options={['3', '4', '6', '9', '12'].map((v) => ({ value: v, label: `${v} months` }))}
            value={String(data.settings.contractMonths)}
            onChange={async (v) => { await setSetting(db, 'contractMonths', Number(v)); await reload(); }}
          />
        </Card>

        {view.readiness ? (
          <Card title="Joining readiness" right={<Badge label={`${view.readiness.ready} of ${view.readiness.total} ready`} tone={view.readiness.ready === view.readiness.total ? 'ok' : 'warn'} />}>
            <ProgressBar value={view.readiness.ready} max={view.readiness.total} tone={view.readiness.ready === view.readiness.total ? 'ok' : 'info'} />
            <Text muted variant="caption">Documents must stay valid until the contract ends on {view.readiness.contractEnd}. This list is a common starting point; your company or flag may ask for others.</Text>
            {view.readiness.items.map((i) => (
              <View key={i.category} style={[styles.row, { paddingVertical: spacing.xs }]}>
                <View style={{ flex: 1 }}>
                  <Text>{catLabel(i.category)}</Text>
                  {i.document ? <Text muted variant="caption">{i.document.validUntil ? `Valid until ${i.document.validUntil}` : 'No expiry'}</Text> : null}
                </View>
                <Badge label={STATE[i.state].label} tone={STATE[i.state].tone} />
              </View>
            ))}
          </Card>
        ) : (
          <Card title="Joining readiness">
            <Text muted>Enter a future joining date to check which documents will be valid for the whole contract.</Text>
          </Card>
        )}

        {view.readiness ? <Button kind="secondary" label="Build joining pack (PDF)" onPress={() => router.push('/pack')} /> : null}

        <Card title="Renewal plan" right={view.tasks.length ? <Badge label={`${view.tasks.length}`} tone="info" /> : undefined}>
          {view.tasks.length === 0 ? <Text muted>Nothing is due in the next 12 months.</Text> : null}
          {view.tasks.map((t) => (
            <View key={t.id} style={{ gap: 2, paddingVertical: spacing.xs, borderBottomWidth: 0.5, borderBottomColor: colors.border }}>
              <View style={styles.row}>
                <Text style={{ flex: 1, fontWeight: t.critical ? '700' : '400' }}>{t.name}</Text>
                {t.slackDays < 0 ? <Badge label="Start now" tone="danger" /> : t.critical ? <Badge label="Critical" tone="warn" /> : null}
              </View>
              <Text muted variant="caption">
                Start by {t.startBy} · {KIND[t.kind]} {t.due}{t.duringContract ? ' · during your contract' : ''}
              </Text>
            </View>
          ))}
          <Text muted variant="caption">
            Start-by dates use typical lead times plus a {data.settings.bufferDays}-day buffer. These are planning assumptions, not rules.
          </Text>
          {view.tasks.length ? <Button kind="secondary" label="Add to calendar (.ics)" onPress={exportCalendar} /> : null}
        </Card>
      </ScrollView>
    </Screen>
  );
}

export default function Planner() {
  return (
    <ProGate feature="RENEWAL_PLANNER" title="The renewal planner">
      <PlannerInner />
    </ProGate>
  );
}
