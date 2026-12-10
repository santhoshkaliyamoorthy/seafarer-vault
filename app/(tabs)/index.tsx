import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo } from 'react';
import { ScrollView, View } from 'react-native';

import { useAppData } from '@/src/data/useAppData';
import { summarise } from '@/src/domain/dashboard';
import { todayIso } from '@/src/domain/expiry';
import { rankLabel } from '@/src/domain/profile/options';
import type { StcwDuration } from '@/src/domain/seatime/seaTimeEngine';
import { Badge, Button, Card, EmptyState, ExpiryBadge, Screen, Skeleton, styles, Text } from '@/src/ui/components';
import { syncReminders } from '@/src/services/reminderSync';
import { spacing } from '@/src/ui/theme';

function Duration({ label, d, method }: { label: string; d: StcwDuration; method: 'CALENDAR' | 'FLAT_30' }) {
  const b = method === 'CALENDAR' ? d.calendar : d.flat30;
  return (
    <View style={{ flex: 1, minWidth: 96 }} accessible accessibilityLabel={`${label}: ${b.months} months ${b.days} days, ${d.totalDays} calendar days`}>
      <Text muted variant="caption">
        {label}
      </Text>
      <Text variant="title">
        {b.months}m {b.days}d
      </Text>
      <Text muted variant="caption">
        {d.totalDays} days
      </Text>
    </View>
  );
}

export default function HomeScreen() {
  const db = useSQLiteContext();
  const { data, loading, error } = useAppData();
  // Keep scheduled reminders in step with the vault whenever Home is shown.
  useEffect(() => {
    if (!loading && data.settings.remindersEnabled) syncReminders(db).catch(() => undefined);
  }, [db, loading, data.documents, data.settings.remindersEnabled, data.settings.reminderOffsets]);
  const asOf = todayIso();
  const s = useMemo(() => summarise(data.documents, data.service, asOf), [data, asOf]);
  const method = data.settings.durationMethod;

  if (loading) return <Skeleton lines={4} />;
  if (error) return <EmptyState title="Couldn't load your data" body={`${error.message}. Close and reopen the app. Your data has not been changed.`} />;

  const name = data.profile?.full_name;
  const current = rankLabel(data.profile?.current_rank);
  const target = rankLabel(data.profile?.target_rank);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={{ gap: 2 }}>
          <Text variant="title" accessibilityRole="header">
            {name ? `Hello, ${name.split(' ')[0]}` : 'Welcome aboard'}
          </Text>
          {current || target ? (
            <Text muted>
              {current ?? 'Rank not set'}
              {target ? `  →  ${target}` : ''}
            </Text>
          ) : null}
        </View>

        <Card title="Sea service" right={<Text muted variant="caption">{method === 'CALENDAR' ? 'STCW calendar' : 'Flat 30-day'}</Text>}>
          {data.service.length === 0 ? (
            <Text muted>No contracts recorded yet.</Text>
          ) : (
            <View style={[styles.row, { flexWrap: 'wrap', alignItems: 'flex-start' }]}>
              <Duration label="Total recorded" d={s.total} method={method} />
              <Duration label="DGS verified" d={s.verified} method={method} />
              <Duration label="Unverified" d={s.unverified} method={method} />
            </View>
          )}
          {s.activeContract ? (
            <Text>
              On board: <Text style={{ fontWeight: '700' }}>{s.activeContract.vessel_name}</Text> since {s.activeContract.sign_on}
            </Text>
          ) : null}
        </Card>

        <Card title="Certificates" right={<Text muted variant="caption">{s.documentCount} in vault</Text>}>
          {s.overdue.length === 0 && s.expiringSoon.length === 0 ? <Text muted>Nothing expired or expiring in the next 90 days.</Text> : null}
          {s.overdue.map((d) => (
            <View key={d.id} style={styles.row}>
              <Text style={{ flex: 1 }}>{d.name}</Text>
              <ExpiryBadge status={d.status} daysLeft={d.daysLeft} />
            </View>
          ))}
          {s.expiringSoon.map((d) => (
            <View key={d.id} style={styles.row}>
              <Text style={{ flex: 1 }}>{d.name}</Text>
              <ExpiryBadge status={d.status} daysLeft={d.daysLeft} />
            </View>
          ))}
          {s.nextMedical ? (
            <View style={styles.row}>
              <Text muted style={{ flex: 1 }}>
                Medical fitness expires {s.nextMedical.expiry_date}
              </Text>
              {s.nextMedical.status === 'OK' ? <Badge label="Valid" tone="ok" /> : null}
            </View>
          ) : null}
        </Card>

        <Card title="Quick actions">
          <View style={{ gap: spacing.sm }}>
            <Button kind="secondary" label="Check eligibility" onPress={() => router.navigate('/career')} />
            <Button kind="secondary" label="Plan renewals and joining" onPress={() => router.push('/planner')} />
            <Button kind="secondary" label="Build joining pack (PDF)" onPress={() => router.push('/pack')} />
            <Button kind="secondary" label="Add certificate" onPress={() => router.push('/document/new')} />
            <Button kind="secondary" label="Add sea service" onPress={() => router.push('/service/new')} />
          </View>
          <Text muted variant="caption">
            Scanning, the renewal calendar and joining packs arrive in the next phases.
          </Text>
        </Card>
      </ScrollView>
    </Screen>
  );
}
