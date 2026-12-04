import { useMemo } from 'react';
import { ActivityIndicator, ScrollView, View as RNView } from 'react-native';

import { Text } from '@/components/Themed';
import { toQualifications, toSeaServiceLog } from '@/src/db/mappers';
import { useAppData } from '@/src/db/useAppData';
import {
  calculateStcwDuration,
  checkChiefMateFgEligibility,
  checkMasterFgEligibility,
  checkTankerDceEligibility,
  checkTankerDceRevalidation,
} from '@/src/engine/seaTimeEngine';
import { todayIso } from '@/src/lib/expiry';
import { Badge, Card, EligibilityCard, styles } from '@/src/ui/components';

const RANK_LABELS: Record<string, string> = {
  MASTER: 'Master',
  CHIEF_OFFICER: 'C/O',
  SECOND_OFFICER: '2/O',
  THIRD_OFFICER: '3/O',
  JUNIOR_OFFICER: 'J/O',
  DECK_CADET: 'Cadet',
  SUPERNUMERARY_TRAINEE: 'Supernumerary',
  OTHER: 'Other',
};

export default function SeaTimeScreen() {
  const { data, loading } = useAppData();
  const asOf = todayIso();

  const view = useMemo(() => {
    if (!data.profile) return null;
    const q = toQualifications(data.documents);
    const logs = data.logs.map(toSeaServiceLog);
    const opts = { asOf, method: data.profile.duration_method };
    const holdsCm = q.cocs.some((c) => c.grade === 'CHIEF_MATE_FG');
    return {
      total: calculateStcwDuration(logs.map((l) => ({ start: l.signOn, end: l.signOff }))),
      next: holdsCm ? checkMasterFgEligibility(q, logs, opts) : checkChiefMateFgEligibility(q, logs, opts),
      nextTitle: holdsCm ? 'Master (FG)' : 'Chief Mate (FG)',
      dceOil: checkTankerDceEligibility('OIL', q, logs, opts),
      dceChem: checkTankerDceEligibility('CHEMICAL', q, logs, opts),
      dceGas: checkTankerDceEligibility('GAS', q, logs, opts),
      revalOil: checkTankerDceRevalidation('OIL', q, logs, opts),
    };
  }, [data, asOf]);

  if (loading || !view) return <ActivityIndicator style={{ marginTop: 40 }} />;
  const { total } = view;

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Card title="Total sea service">
        <RNView style={styles.row}>
          <RNView>
            <Text style={styles.muted}>STCW calendar</Text>
            <Text style={styles.big}>
              {total.calendar.months}m {total.calendar.days}d
            </Text>
          </RNView>
          <RNView>
            <Text style={styles.muted}>Flat 30-day</Text>
            <Text style={styles.big}>
              {total.flat30.months}m {total.flat30.days}d
            </Text>
          </RNView>
          <RNView>
            <Text style={styles.muted}>Days</Text>
            <Text style={styles.big}>{total.totalDays}</Text>
          </RNView>
        </RNView>
        {total.overlapDays > 0 ? <Text style={styles.muted}>{total.overlapDays} overlapping day(s) counted once.</Text> : null}
      </Card>

      <EligibilityCard title={view.nextTitle} result={view.next} />
      <EligibilityCard title="Advanced DCE: Oil" result={view.dceOil} />
      <EligibilityCard title="Advanced DCE: Chemical" result={view.dceChem} />
      <EligibilityCard title="Advanced DCE: Gas" result={view.dceGas} />
      <EligibilityCard title="DCE revalidation: Oil" result={view.revalOil} />

      <Card title={`Contracts (${data.logs.length})`}>
        {data.logs.map((l) => {
          const d = calculateStcwDuration([{ start: l.sign_on, end: l.sign_off }]);
          return (
            <RNView key={l.id} style={[styles.row, { paddingVertical: 6 }]}>
              <RNView style={{ flex: 1 }}>
                <Text>
                  {l.vessel_name} · {RANK_LABELS[l.rank] ?? l.rank}
                </Text>
                <Text style={styles.muted}>
                  {l.sign_on} → {l.sign_off} · {d.calendar.months}m {d.calendar.days}d · {l.gross_tonnage.toLocaleString()} GT
                </Text>
              </RNView>
              <Badge label={l.is_dgs_verified ? 'DGS verified' : 'Unverified'} tone={l.is_dgs_verified ? 'ok' : 'warn'} />
            </RNView>
          );
        })}
      </Card>
    </ScrollView>
  );
}
