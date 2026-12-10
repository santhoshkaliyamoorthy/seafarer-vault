import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text as RNText, View, type TextProps } from 'react-native';

import type { ExpiryStatus } from '@/src/domain/expiry';
import type { EligibilityResult } from '@/src/domain/seatime/seaTimeEngine';

import { font, minTouch, radius, spacing, useTheme } from './theme';

type Tone = 'ok' | 'warn' | 'danger' | 'info' | 'muted';

export function Text({ style, muted, variant = 'body', ...rest }: TextProps & { muted?: boolean; variant?: keyof typeof font }) {
  const { colors } = useTheme();
  return (
    <RNText
      maxFontSizeMultiplier={2}
      style={[{ color: muted ? colors.textMuted : colors.text, fontSize: font[variant] }, variant === 'title' && { fontWeight: '700' }, variant === 'display' && { fontWeight: '800' }, style]}
      {...rest}
    />
  );
}

export function Screen({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return <View style={{ flex: 1, backgroundColor: colors.background }}>{children}</View>;
}

export function Card({ title, children, right }: { title?: string; children: ReactNode; right?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {title ? (
        <View style={styles.cardHeader}>
          <Text variant="bodyLarge" style={{ fontWeight: '700', flexShrink: 1 }} accessibilityRole="header">
            {title}
          </Text>
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function ProgressBar({ value, max, tone = 'info', label }: { value: number; max: number; tone?: Tone; label?: string }) {
  const { colors } = useTheme();
  const pct = max <= 0 ? 0 : Math.max(0, Math.min(1, value / max));
  const color = tone === 'muted' ? colors.textMuted : colors[tone];
  return (
    <View
      style={[styles.track, { backgroundColor: colors.track }]}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}>
      <View style={[styles.fill, { width: `${pct * 100}%`, backgroundColor: color }]} />
    </View>
  );
}

export function Badge({ label, tone }: { label: string; tone: Tone }) {
  const { colors } = useTheme();
  const color = tone === 'muted' ? colors.textMuted : colors[tone];
  return (
    <View style={[styles.badge, { borderColor: color }]}>
      <Text variant="caption" style={{ color, fontWeight: '700' }}>
        {label}
      </Text>
    </View>
  );
}

export function ExpiryBadge({ status, daysLeft }: { status: ExpiryStatus; daysLeft: number | null }) {
  switch (status) {
    case 'EXPIRED':
      return <Badge label={`Expired ${Math.abs(daysLeft ?? 0)}d ago`} tone="danger" />;
    case 'DUE_30':
      return <Badge label={`Expires in ${daysLeft}d`} tone="danger" />;
    case 'DUE_90':
    case 'DUE_180':
      return <Badge label={`Expires in ${daysLeft}d`} tone="warn" />;
    case 'OK':
      return <Badge label="Valid" tone="ok" />;
    default:
      return <Badge label="No expiry" tone="muted" />;
  }
}

export function Button({ label, onPress, kind = 'primary', disabled, accessibilityHint }: { label: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'danger' | 'ghost'; disabled?: boolean; accessibilityHint?: string }) {
  const { colors } = useTheme();
  const bg = kind === 'primary' ? colors.primary : kind === 'danger' ? colors.danger : 'transparent';
  const fg = kind === 'primary' ? colors.onPrimary : kind === 'danger' ? colors.white : colors.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, borderColor: kind === 'secondary' ? colors.primary : bg, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
      ]}>
      <Text style={{ color: fg, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({ options, value, onChange, label }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.segmented, { borderColor: colors.primary }]} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            style={[styles.segment, active && { backgroundColor: colors.primary }]}>
            <Text style={{ fontWeight: '700', color: active ? colors.onPrimary : colors.text }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <Text variant="title" style={{ textAlign: 'center' }}>
        {title}
      </Text>
      <Text muted style={{ textAlign: 'center' }}>
        {body}
      </Text>
      {action}
    </View>
  );
}

/** Low-cost skeleton: static blocks, no animation (brief §15: no battery-hungry animation). */
export function Skeleton({ lines = 3 }: { lines?: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: spacing.sm, padding: spacing.lg }} accessibilityLabel="Loading" accessibilityRole="progressbar">
      {Array.from({ length: lines }, (_, i) => (
        <View key={i} style={{ height: 56, borderRadius: radius.md, backgroundColor: colors.surfaceAlt }} />
      ))}
      <ActivityIndicator color={colors.primary} />
    </View>
  );
}

export function fmtMonths(m: number): string {
  const whole = Math.floor(m + 1e-9);
  const days = Math.round((m - whole) * 30);
  return days === 0 ? `${whole}m` : `${whole}m ${days}d`;
}

export function EligibilityCard({ title, result }: { title: string; result: EligibilityResult }) {
  const { colors } = useTheme();
  return (
    <Card title={title} right={<Badge label={result.eligible ? 'Meets these checks' : 'Not yet'} tone={result.eligible ? 'ok' : 'warn'} />}>
      {result.checks.map((c) => (
        <View key={c.id} style={styles.checkRow} accessible accessibilityLabel={`${c.label}: ${c.met ? 'met' : 'not met'}`}>
          <Text style={{ color: c.met ? colors.ok : colors.danger, fontWeight: '800', width: 20 }}>{c.met ? '✓' : '✕'}</Text>
          <View style={{ flex: 1, gap: 2 }}>
            <Text>{c.label}</Text>
            {c.unit === 'months' ? (
              <>
                <Text muted variant="caption">
                  {fmtMonths(c.actual)} of {fmtMonths(c.required)}
                </Text>
                <ProgressBar value={c.actual} max={c.required} tone={c.met ? 'ok' : 'info'} />
              </>
            ) : c.unit === 'operations' ? (
              <Text muted variant="caption">
                {c.actual} of {c.required}
              </Text>
            ) : null}
            <Text muted variant="caption">
              {c.source}
            </Text>
          </View>
        </View>
      ))}
      {result.warnings.map((w) => (
        <Text key={w} variant="caption" style={{ color: colors.warn }}>
          ⚠︎ {w}
        </Text>
      ))}
    </Card>
  );
}

export const styles = StyleSheet.create({
  scroll: { padding: spacing.lg, gap: spacing.md },
  card: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm, borderWidth: StyleSheet.hairlineWidth },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', marginTop: 4 },
  fill: { height: 8, borderRadius: 4 },
  badge: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
  checkRow: { flexDirection: 'row', gap: spacing.sm, paddingVertical: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  button: { minHeight: minTouch, borderRadius: radius.md, borderWidth: 1.5, paddingHorizontal: spacing.lg, alignItems: 'center', justifyContent: 'center' },
  segmented: { flexDirection: 'row', borderRadius: radius.md, borderWidth: 1.5, overflow: 'hidden' },
  segment: { flex: 1, minHeight: minTouch, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.sm },
  empty: { padding: spacing.xxl, gap: spacing.md, alignItems: 'center' },
});
