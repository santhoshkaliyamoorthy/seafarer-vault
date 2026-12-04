import { Pressable, StyleSheet, View as RNView } from 'react-native';

import { Text, View } from '@/components/Themed';
import type { EligibilityResult } from '@/src/engine/seaTimeEngine';
import type { ExpiryStatus } from '@/src/lib/expiry';

export const palette = {
  ok: '#1b7f3b',
  warn: '#b26a00',
  bad: '#b3261e',
  muted: '#8a8f98',
  track: '#e3e6ea',
  accent: '#1f5fa8',
};

export function Card({ title, children, right }: { title?: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <View style={styles.card} lightColor="#f6f7f9" darkColor="#16181c">
      {title ? (
        <RNView style={styles.cardHeader}>
          <Text style={styles.cardTitle}>{title}</Text>
          {right}
        </RNView>
      ) : null}
      {children}
    </View>
  );
}

export function ProgressBar({ value, max, color = palette.accent }: { value: number; max: number; color?: string }) {
  const pct = max <= 0 ? 0 : Math.max(0, Math.min(1, value / max));
  return (
    <RNView style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}>
      <RNView style={[styles.fill, { width: `${pct * 100}%`, backgroundColor: color }]} />
    </RNView>
  );
}

export function Badge({ label, tone }: { label: string; tone: 'ok' | 'warn' | 'bad' | 'muted' }) {
  return (
    <RNView style={[styles.badge, { borderColor: palette[tone] }]}>
      <Text style={[styles.badgeText, { color: palette[tone] }]}>{label}</Text>
    </RNView>
  );
}

export function expiryBadge(status: ExpiryStatus, daysLeft: number | null) {
  switch (status) {
    case 'EXPIRED':
      return <Badge label={`Expired ${Math.abs(daysLeft ?? 0)}d ago`} tone="bad" />;
    case 'DUE_30':
      return <Badge label={`${daysLeft}d left`} tone="bad" />;
    case 'DUE_90':
    case 'DUE_180':
      return <Badge label={`${daysLeft}d left`} tone="warn" />;
    case 'OK':
      return <Badge label="Valid" tone="ok" />;
    default:
      return <Badge label="No expiry" tone="muted" />;
  }
}

export function fmtMonths(m: number): string {
  const whole = Math.floor(m + 1e-9);
  const days = Math.round((m - whole) * 30);
  return days === 0 ? `${whole}m` : `${whole}m ${days}d`;
}

export function EligibilityCard({ title, result }: { title: string; result: EligibilityResult }) {
  return (
    <Card title={title} right={<Badge label={result.eligible ? 'Eligible' : 'Not yet'} tone={result.eligible ? 'ok' : 'warn'} />}>
      {result.checks.map((c) => (
        <RNView key={c.id} style={styles.checkRow}>
          <Text style={[styles.checkMark, { color: c.met ? palette.ok : palette.bad }]}>{c.met ? '✓' : '✕'}</Text>
          <RNView style={{ flex: 1 }}>
            <Text style={styles.checkLabel}>{c.label}</Text>
            {c.unit === 'months' ? (
              <>
                <Text style={styles.checkMeta}>
                  {fmtMonths(c.actual)} of {fmtMonths(c.required)}
                </Text>
                <ProgressBar value={c.actual} max={c.required} color={c.met ? palette.ok : palette.accent} />
              </>
            ) : c.unit === 'operations' ? (
              <Text style={styles.checkMeta}>
                {c.actual} of {c.required}
              </Text>
            ) : null}
            <Text style={styles.source}>{c.source}</Text>
          </RNView>
        </RNView>
      ))}
      {result.warnings.map((w) => (
        <Text key={w} style={styles.warning}>
          ⚠︎ {w}
        </Text>
      ))}
    </Card>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <RNView style={styles.segmented}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[styles.segment, active && { backgroundColor: palette.accent }]}>
            <Text style={[styles.segmentText, active && { color: '#fff' }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </RNView>
  );
}

export const styles = StyleSheet.create({
  screen: { padding: 16, gap: 12 },
  card: { borderRadius: 12, padding: 14, gap: 8 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 16, fontWeight: '600' },
  track: { height: 8, borderRadius: 4, backgroundColor: palette.track, overflow: 'hidden', marginTop: 4 },
  fill: { height: 8, borderRadius: 4 },
  badge: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { fontSize: 12, fontWeight: '600' },
  checkRow: { flexDirection: 'row', gap: 8, paddingVertical: 4 },
  checkMark: { fontSize: 16, width: 18, fontWeight: '700' },
  checkLabel: { fontSize: 14 },
  checkMeta: { fontSize: 13, color: palette.muted },
  source: { fontSize: 11, color: palette.muted, marginTop: 2 },
  warning: { fontSize: 12, color: palette.warn },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  muted: { color: palette.muted, fontSize: 13 },
  big: { fontSize: 28, fontWeight: '700' },
  segmented: { flexDirection: 'row', borderRadius: 8, borderWidth: 1, borderColor: palette.accent, overflow: 'hidden' },
  segment: { flex: 1, paddingVertical: 8, alignItems: 'center' },
  segmentText: { fontSize: 14, fontWeight: '600' },
});
