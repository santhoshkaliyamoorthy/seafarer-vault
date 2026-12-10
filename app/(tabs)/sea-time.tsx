import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { useAppData } from '@/src/data/useAppData';
import { todayIso } from '@/src/domain/expiry';
import { rankLabel } from '@/src/domain/profile/options';
import { analyseService, type ServiceRecordInput } from '@/src/domain/seatime/analysis';
import { CONVENTIONS, conventionFor } from '@/src/domain/seatime/conventions';
import type { StcwDuration } from '@/src/domain/seatime/seaTimeEngine';
import { Badge, Button, Card, EmptyState, Screen, Skeleton, styles, Text } from '@/src/ui/components';
import { VESSEL_TYPES } from '@/src/ui/ServiceForm';
import { minTouch, spacing, useTheme } from '@/src/ui/theme';

const fmt = (d: StcwDuration, method: 'CALENDAR' | 'FLAT_30') => {
  const b = method === 'CALENDAR' ? d.calendar : d.flat30;
  return `${b.months}m ${b.days}d`;
};

export default function SeaTimeScreen() {
  const { data, loading } = useAppData();
  const { colors } = useTheme();
  const asOf = todayIso();
  const convention = useMemo(() => {
    const base = conventionFor(data.profile?.administration ?? 'IN_DGS');
    // The Settings toggle lets the user view the other month method; the day count rule stays.
    return data.settings.durationMethod === base.monthMethod ? base : { ...base, monthMethod: data.settings.durationMethod };
  }, [data.profile?.administration, data.settings.durationMethod]);

  const a = useMemo(() => {
    const records: ServiceRecordInput[] = data.service.map((s) => ({
      id: s.id, vesselKey: s.vessel_id, vesselName: s.vessel_name, vesselType: s.vessel_type, rank: s.rank, signOn: s.sign_on,
      signOff: s.sign_off, expectedSignOff: s.expected_sign_off, isDgsVerified: s.is_dgs_verified === 1,
    }));
    return analyseService(records, asOf, convention);
  }, [data.service, asOf, convention]);

  if (loading) return <Skeleton />;

  const add = (
    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
      <View style={{ flex: 1 }}><Button label="Add by hand" onPress={() => router.push('/service/new')} /></View>
      <View style={{ flex: 1 }}><Button label="Scan CDC" kind="secondary" onPress={() => router.push('/service/scan')} /></View>
    </View>
  );
  if (data.service.length === 0) {
    return (
      <Screen>
        <EmptyState title="No sea service yet" body="Add each contract from your CDC. Overlaps and duplicates are detected automatically." action={add} />
      </Screen>
    );
  }

  const m = convention.monthMethod;
  const byId = new Map(a.contracts.map((c) => [c.id, c]));

  return (
    <Screen>
      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: 96 }]}>
        <Card title="Total sea service" right={<Badge label={convention.status === 'VERIFIED' ? convention.label : 'Convention unverified'} tone={convention.status === 'VERIFIED' ? 'info' : 'warn'} />}>
          <Text variant="display" accessibilityLabel={`${a.ymd.years} years ${a.ymd.months} months ${a.ymd.days} days`}>
            {a.ymd.years}y {a.ymd.months}m {a.ymd.days}d
          </Text>
          <Text muted>
            {a.total.totalDays} calendar days · {m === 'CALENDAR' ? 'STCW calendar months' : 'flat 30-day months'}
            {m === 'CALENDAR' ? ` (flat 30-day: ${fmt(a.total, 'FLAT_30')})` : ''}
          </Text>
          <View style={[styles.row, { flexWrap: 'wrap' }]}>
            <View><Text muted variant="caption">DGS verified</Text><Text>{fmt(a.verified, m)}</Text></View>
            <View><Text muted variant="caption">Unverified</Text><Text style={{ color: a.unverified.totalDays ? colors.warn : colors.text }}>{fmt(a.unverified, m)}</Text></View>
            <View><Text muted variant="caption">Overlap removed</Text><Text>{a.total.overlapDays} days</Text></View>
          </View>
          <Text muted variant="caption">{convention.source}</Text>
        </Card>

        {a.issues.length ? (
          <Card title={`Check these (${a.issues.length})`}>
            {a.issues.map((i, idx) => (
              <Text key={idx} style={{ color: i.kind === 'ONGOING' ? colors.textMuted : colors.warn }}>
                {i.kind === 'ONGOING' ? '• ' : '⚠︎ '}
                {i.message}
              </Text>
            ))}
          </Card>
        ) : null}

        <Card title="By rank">
          {Object.entries(a.byRank).map(([rank, d]) => (
            <View key={rank} style={styles.row}><Text>{rankLabel(rank)}</Text><Text>{fmt(d, m)}</Text></View>
          ))}
        </Card>
        <Card title="By vessel type">
          {Object.entries(a.byVesselType).map(([t, d]) => (
            <View key={t} style={styles.row}><Text>{VESSEL_TYPES.find((v) => v.value === t)?.label ?? t}</Text><Text>{fmt(d, m)}</Text></View>
          ))}
        </Card>

        <Card title={`Contracts (${data.service.length})`}>
          <Text muted variant="caption">Whole months per contract, then leftover days. Leftover days from all contracts are added up at 30 days to a month.</Text>
          {data.service.map((s) => {
            const c = byId.get(s.id);
            return (
              <Pressable
                key={s.id}
                onPress={() => router.push({ pathname: '/service/edit', params: { id: s.id } })}
                accessibilityRole="button"
                style={[styles.row, { minHeight: minTouch, paddingVertical: spacing.sm, borderBottomWidth: 0.5, borderBottomColor: colors.border }]}>
                <View style={{ flex: 1 }}>
                  <Text>{s.vessel_name} · {rankLabel(s.rank)}</Text>
                  <Text muted variant="caption">
                    {s.sign_on} → {s.sign_off ?? 'on board'}
                    {c ? ` · ${c.calendarDays}d = ${c.wholeMonths}m + ${c.residualDays}d` : ' · not counted'}
                    {s.gross_tonnage ? ` · ${s.gross_tonnage.toLocaleString()} GT` : ''}
                  </Text>
                </View>
                <Badge label={s.is_dgs_verified ? 'Verified' : 'Unverified'} tone={s.is_dgs_verified ? 'ok' : 'warn'} />
              </Pressable>
            );
          })}
        </Card>
      </ScrollView>
      <View style={{ position: 'absolute', left: spacing.lg, right: spacing.lg, bottom: spacing.lg }}>{add}</View>
    </Screen>
  );
}
