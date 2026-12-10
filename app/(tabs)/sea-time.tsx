import { useMemo } from 'react';
import { ScrollView, View } from 'react-native';

import { useAppData } from '@/src/data/useAppData';
import { todayIso } from '@/src/domain/expiry';
import { rankLabel } from '@/src/domain/profile/options';
import { calculateStcwDuration } from '@/src/domain/seatime/seaTimeEngine';
import { Badge, Card, EmptyState, Screen, Skeleton, styles, Text } from '@/src/ui/components';
import { spacing, useTheme } from '@/src/ui/theme';

export default function SeaTimeScreen() {
  const { data, loading } = useAppData();
  const { colors } = useTheme();
  const asOf = todayIso();

  const total = useMemo(
    () => calculateStcwDuration(data.service.filter((s) => s.sign_on <= asOf).map((s) => ({ start: s.sign_on, end: s.sign_off && s.sign_off < asOf ? s.sign_off : asOf }))),
    [data.service, asOf],
  );

  if (loading) return <Skeleton />;
  if (data.service.length === 0) {
    return (
      <Screen>
        <EmptyState title="No sea service yet" body="Adding contracts by hand or from a CDC scan comes in the next update (Phase 4)." />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Card title="Total sea service">
          <View style={[styles.row, { flexWrap: 'wrap' }]}>
            {[
              ['STCW calendar', `${total.calendar.months}m ${total.calendar.days}d`],
              ['Flat 30-day', `${total.flat30.months}m ${total.flat30.days}d`],
              ['Calendar days', String(total.totalDays)],
            ].map(([k, v]) => (
              <View key={k} style={{ minWidth: 96 }} accessible accessibilityLabel={`${k}: ${v}`}>
                <Text muted variant="caption">
                  {k}
                </Text>
                <Text variant="title">{v}</Text>
              </View>
            ))}
          </View>
          {total.overlapDays > 0 ? <Text muted variant="caption">{total.overlapDays} overlapping day(s) counted once.</Text> : null}
        </Card>

        <Card title={`Contracts (${data.service.length})`}>
          {data.service.map((s) => {
            const end = s.sign_off ?? asOf;
            const d = s.sign_on <= end ? calculateStcwDuration([{ start: s.sign_on, end }]) : null;
            return (
              <View key={s.id} style={[styles.row, { paddingVertical: spacing.sm, borderBottomWidth: 0.5, borderBottomColor: colors.border }]}>
                <View style={{ flex: 1 }}>
                  <Text>
                    {s.vessel_name} · {rankLabel(s.rank)}
                  </Text>
                  <Text muted variant="caption">
                    {s.sign_on} → {s.sign_off ?? 'ongoing'}
                    {d ? ` · ${d.calendar.months}m ${d.calendar.days}d` : ''}
                    {s.gross_tonnage ? ` · ${s.gross_tonnage.toLocaleString()} GT` : ''}
                  </Text>
                </View>
                <Badge label={s.is_dgs_verified ? 'DGS verified' : 'Unverified'} tone={s.is_dgs_verified ? 'ok' : 'warn'} />
              </View>
            );
          })}
        </Card>
      </ScrollView>
    </Screen>
  );
}
