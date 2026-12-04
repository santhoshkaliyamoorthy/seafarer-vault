import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, ScrollView } from 'react-native';

import { Text } from '@/components/Themed';
import { resetDemoData } from '@/src/db/seed';
import { useAppData } from '@/src/db/useAppData';
import { RULES, type DurationMethod } from '@/src/engine/rules.config';
import { Card, palette, Segmented, styles } from '@/src/ui/components';

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const { data, reload } = useAppData();
  const method = data.profile?.duration_method ?? RULES.duration.defaultMethod;

  async function setMethod(m: DurationMethod) {
    await db.runAsync(`UPDATE seafarer_profile SET duration_method = ?, updated_at = datetime('now') WHERE id = 1`, m);
    await reload();
  }

  async function reset() {
    await resetDemoData(db);
    await reload();
  }

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Card title="Month counting">
        <Segmented<DurationMethod>
          value={method}
          onChange={setMethod}
          options={[
            { value: 'CALENDAR', label: 'STCW calendar' },
            { value: 'FLAT_30', label: 'Flat 30-day' },
          ]}
        />
        <Text style={styles.muted}>
          STCW calendar counts whole calendar months per contract, then pools leftover days at 30 to a month (STCW Reg. I/1, MS
          (STCW) Rules 2014 Rule 4(31)). Flat 30-day divides total days by 30. Eligibility checks use the method chosen here.
        </Text>
      </Card>

      <Card title="Rules">
        <Text style={styles.muted}>Rule set {RULES.version}, based on MS (STCW for Seafarers) Rules 2014 and DGS Circular 43 of 2025.</Text>
        <Text style={styles.muted}>
          C/O reduction needs Chief Mate CoC: {RULES.masterFG.chiefOfficerReduction.requireChiefMateCocHeld ? 'yes' : 'no'} · Count only
          DGS-verified service: {RULES.verification.countOnlyDgsVerified ? 'yes' : 'no'}
        </Text>
      </Card>

      <Card title="Demo data">
        <Pressable onPress={reset} accessibilityRole="button">
          <Text style={{ color: palette.bad, fontWeight: '600' }}>Reset to demo data</Text>
        </Pressable>
        <Text style={styles.muted}>Deletes everything on this device and reloads the sample seafarer.</Text>
      </Card>
    </ScrollView>
  );
}
