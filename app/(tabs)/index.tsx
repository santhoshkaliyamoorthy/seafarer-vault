import { useMemo } from 'react';
import { ActivityIndicator, ScrollView, View as RNView } from 'react-native';

import { Text } from '@/components/Themed';
import { toQualifications, toSeaServiceLog } from '@/src/db/mappers';
import { useAppData } from '@/src/db/useAppData';
import { checkMasterFgEligibility } from '@/src/engine/seaTimeEngine';
import { expiryAlerts, todayIso } from '@/src/lib/expiry';
import { Card, expiryBadge, fmtMonths, palette, ProgressBar, styles } from '@/src/ui/components';

export default function DashboardScreen() {
  const { data, loading } = useAppData();
  const asOf = todayIso();

  const master = useMemo(() => {
    if (!data.profile) return null;
    return checkMasterFgEligibility(toQualifications(data.documents), data.logs.map(toSeaServiceLog), {
      asOf,
      method: data.profile.duration_method,
    });
  }, [data, asOf]);

  const alerts = useMemo(() => expiryAlerts(data.documents, asOf), [data.documents, asOf]);

  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} />;

  const total = master?.checks.find((c) => c.id === 'total');

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text style={styles.muted}>
        {data.profile?.full_name} · INDoS {data.profile?.indos_no} · CDC {data.profile?.cdc_no}
      </Text>

      {master && total ? (
        <Card title="Next CoC: Master (FG)">
          <Text style={styles.big}>
            {fmtMonths(total.actual)} <Text style={styles.muted}>of {fmtMonths(master.requiredTotalMonths)}</Text>
          </Text>
          <ProgressBar value={total.actual} max={master.requiredTotalMonths} color={master.eligible ? palette.ok : palette.accent} />
          <Text style={styles.muted}>
            {master.eligible
              ? 'All sea-service conditions met.'
              : `${master.checks.filter((c) => !c.met).length} condition(s) still open. See the Sea Time tab.`}
            {master.reductionMonths > 0 ? ` Chief Officer reduction: ${fmtMonths(master.reductionMonths)}.` : ''}
          </Text>
          <Text style={styles.muted}>Method: {master.method === 'CALENDAR' ? 'STCW calendar months' : 'flat 30-day months'}</Text>
        </Card>
      ) : null}

      <Card title={`Expiry alerts (${alerts.length})`}>
        {alerts.length === 0 ? <Text style={styles.muted}>Nothing expires in the next 180 days.</Text> : null}
        {alerts.map((d) => (
          <RNView key={d.id} style={[styles.row, { paddingVertical: 6 }]}>
            <RNView style={{ flex: 1 }}>
              <Text>{d.title}</Text>
              <Text style={styles.muted}>Expires {d.expiry_date}</Text>
            </RNView>
            {expiryBadge(d.status, d.daysLeft)}
          </RNView>
        ))}
      </Card>

      {data.packs.map((p) => (
        <Card key={p.id} title={p.title}>
          <Text style={styles.muted}>
            Joining {p.joining_date} · {(JSON.parse(p.document_ids) as string[]).length} documents · {p.status}
          </Text>
        </Card>
      ))}
    </ScrollView>
  );
}
