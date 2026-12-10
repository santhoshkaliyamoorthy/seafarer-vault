import { router, Stack } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView } from 'react-native';
import type { PurchasesPackage } from 'react-native-purchases';

import { buy, manageSubscription, proPackages, restore, subscriptionsConfigured } from '@/src/services/subscription/revenuecat';
import { Button, Card, Screen, Skeleton, styles, Text } from '@/src/ui/components';
import { useTheme } from '@/src/ui/theme';

export default function Paywall() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [pkgs, setPkgs] = useState<PurchasesPackage[] | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!subscriptionsConfigured) return router.back();
    proPackages().then(setPkgs).catch((e) => { setPkgs([]); setMsg(`Could not load prices: ${e instanceof Error ? e.message : String(e)}`); });
  }, []);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setMsg(null);
    try {
      const r = (await fn()) as { proActive?: boolean } | null;
      if (r?.proActive) router.back();
      else if (r) setMsg('No active SeafarerVault Pro subscription was found.');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  if (!pkgs) return <Skeleton />;
  return (
    <Screen>
      <Stack.Screen options={{ title: 'SeafarerVault Pro' }} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Card title="Pro features">
          <Text>• Scan CDC pages and read them on your phone</Text>
          <Text>• Joining-pack PDF</Text>
          <Text>• Renewal planner and calendar export</Text>
          <Text muted variant="caption">
            Your documents always stay yours: viewing, sharing, backup, restore and deleting are free, with or without Pro.
          </Text>
        </Card>
        {pkgs.map((p) => (
          <Button key={p.identifier} label={`${p.product.title}: ${p.product.priceString}`} onPress={() => run(() => buy(db, p))} disabled={busy} />
        ))}
        {pkgs.length === 0 && !msg ? <Text muted>No subscription options are available right now.</Text> : null}
        <Button kind="secondary" label="Restore purchases" onPress={() => run(() => restore(db))} disabled={busy} />
        <Button kind="ghost" label="Manage subscription" onPress={() => manageSubscription().catch((e) => setMsg(String(e)))} />
        {msg ? <Text style={{ color: colors.danger }} accessibilityRole="alert">{msg}</Text> : null}
        <Text muted variant="caption">
          Subscriptions renew automatically until cancelled in your App Store or Google Play account. Payment is charged to your store account.
        </Text>
      </ScrollView>
    </Screen>
  );
}
