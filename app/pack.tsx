import { Stack } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';

import { useAppData } from '@/src/data/useAppData';
import { todayIso } from '@/src/domain/expiry';
import { buildJoiningPack, SIZE_TARGETS, type PackResult, type SizeTarget } from '@/src/domain/pack/joiningPack';
import { joiningListFor } from '@/src/domain/planning/renewalPlanner';
import { rankLabel } from '@/src/domain/profile/options';
import { assemblePackItems } from '@/src/services/pack/assemble';
import { nativeImagePrep, sharePackPdf } from '@/src/services/pack/nativePack';
import { vaultService } from '@/src/services/vault';
import { Badge, Button, Card, Screen, Segmented, Skeleton, styles, Text } from '@/src/ui/components';
import { Field } from '@/src/ui/form';
import { minTouch, spacing, useTheme } from '@/src/ui/theme';
import { ProGate } from '@/src/ui/ProGate';

const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;

function JoiningPackInner() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { data, loading } = useAppData();
  const [orderState, setOrder] = useState<string[] | null>(null);
  const [selectedState, setSelected] = useState<Set<string> | null>(null);
  const [watermark, setWatermark] = useState('');
  const [hideNumbers, setHideNumbers] = useState<'yes' | 'no'>('no');
  const [target, setTarget] = useState<SizeTarget>('EMAIL');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PackResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Start with the documents usually asked for when joining, in that order, until the user changes it.
  const defaults = useMemo(() => {
    const list = data.settings.joiningList ?? joiningListFor(data.profile?.department ?? null);
    const docs = data.documents.filter((d) => d.status === 'ACTIVE');
    const rank = (c: string) => (list.indexOf(c) === -1 ? 999 : list.indexOf(c));
    const sorted = [...docs].sort((a, b) => rank(a.category_code) - rank(b.category_code) || a.name.localeCompare(b.name));
    return { order: sorted.map((d) => d.id), selected: new Set(sorted.filter((d) => list.includes(d.category_code)).map((d) => d.id)) };
  }, [data]);
  const order = orderState ?? defaults.order;
  const selected = selectedState ?? defaults.selected;

  const byId = useMemo(() => new Map(data.documents.map((d) => [d.id, d])), [data.documents]);
  const chosen = order.filter((id) => selected.has(id));

  function move(id: string, dir: -1 | 1) {
    setOrder((prev) => {
      const o = prev ?? defaults.order;
      const i = o.indexOf(id);
      const j = i + dir;
      if (j < 0 || j >= o.length) return o;
      const next = [...o];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
    setResult(null);
  }

  async function build() {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const items = await assemblePackItems(db, vaultService(db), chosen, nativeImagePrep, target);
      const p = data.profile;
      setResult(await buildJoiningPack(items, {
        holderName: p?.full_name || 'Seafarer',
        holderRank: p?.current_rank ? (rankLabel(p.current_rank) ?? null) : null,
        watermark: watermark.trim() || null,
        hideNumbers: hideNumbers === 'yes',
        generatedOn: todayIso(),
      }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function share() {
    if (!result) return;
    Alert.alert(
      'Share these documents?',
      `This sends copies of ${chosen.length} documents outside SeafarerVault, unencrypted. Only share with people you trust, such as your company.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Share', onPress: () => sharePackPdf(result.bytes, `Joining documents ${todayIso()}`).catch((e) => setError(String(e))) },
      ],
    );
  }

  if (loading) return <Skeleton />;

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Joining pack' }} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Card title="Documents" right={<Badge label={`${chosen.length} chosen`} tone="info" />}>
          {order.length === 0 ? <Text muted>Add documents to the vault first.</Text> : null}
          {order.map((id, i) => {
            const d = byId.get(id);
            if (!d) return null;
            const on = selected.has(id);
            return (
              <View key={id} style={[styles.row, { minHeight: minTouch, borderBottomWidth: 0.5, borderBottomColor: colors.border }]}>
                <Pressable
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: minTouch }}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  onPress={() => {
                    setSelected((s) => { const n = new Set(s ?? defaults.selected); if (n.has(id)) n.delete(id); else n.add(id); return n; });
                    setResult(null);
                  }}>
                  <Text style={{ width: 24, fontWeight: '800', color: on ? colors.ok : colors.textMuted }}>{on ? '☑' : '☐'}</Text>
                  <Text style={{ flex: 1 }}>{d.name}</Text>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`Move ${d.name} up`} disabled={i === 0} onPress={() => move(id, -1)} style={{ padding: spacing.sm, minWidth: minTouch, alignItems: 'center' }}>
                  <Text muted={i === 0}>▲</Text>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`Move ${d.name} down`} disabled={i === order.length - 1} onPress={() => move(id, 1)} style={{ padding: spacing.sm, minWidth: minTouch, alignItems: 'center' }}>
                  <Text muted={i === order.length - 1}>▼</Text>
                </Pressable>
              </View>
            );
          })}
        </Card>

        <Card title="Options">
          <Field label="Watermark (optional)" value={watermark} onChangeText={(t) => { setWatermark(t); setResult(null); }} placeholder="For ABC Shipping joining only" maxLength={60} />
          <Segmented<'yes' | 'no'>
            label="Certificate numbers on the index"
            value={hideNumbers}
            onChange={(v) => { setHideNumbers(v); setResult(null); }}
            options={[{ value: 'no', label: 'Show' }, { value: 'yes', label: 'Hide' }]}
          />
          <Text muted variant="caption">Hiding removes numbers from the cover and index only. The document images are not changed.</Text>
          <Segmented<SizeTarget>
            label="File size"
            value={target}
            onChange={(v) => { setTarget(v); setResult(null); }}
            options={(Object.keys(SIZE_TARGETS) as SizeTarget[]).map((k) => ({ value: k, label: SIZE_TARGETS[k].label }))}
          />
        </Card>

        {error ? <Text style={{ color: colors.danger }} accessibilityRole="alert">{error}</Text> : null}
        <Button label={busy ? 'Building…' : 'Build PDF'} onPress={build} disabled={busy || chosen.length === 0} />

        {result ? (
          <Card title="Ready" right={<Badge label={`${result.pageCount} pages · ${mb(result.bytes.byteLength)}`} tone="ok" />}>
            {result.bytes.byteLength > SIZE_TARGETS[target].warnBytes ? (
              <Text style={{ color: colors.warn }}>This file is large and may be too big to email. Try the smaller size, or fewer documents.</Text>
            ) : null}
            {result.warnings.map((w) => <Text key={w} variant="caption" style={{ color: colors.warn }}>⚠︎ {w}</Text>)}
            <Button label="Share PDF" onPress={share} />
          </Card>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

export default function JoiningPack() {
  return (
    <ProGate feature="JOINING_PACK" title="The joining pack">
      <JoiningPackInner />
    </ProGate>
  );
}
