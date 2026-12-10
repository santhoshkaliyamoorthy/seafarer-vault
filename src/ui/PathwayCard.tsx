import { Linking, View } from 'react-native';

import type { PathwayResult } from '@/src/domain/rules/evaluate';
import type { RuleCheck } from '@/src/domain/seatime/seaTimeEngine';

import { Badge, Card, fmtMonths, ProgressBar, styles, Text } from './components';
import { useTheme } from './theme';

const OUTCOME = {
  ELIGIBLE: { label: 'Sea service met', tone: 'ok' },
  NOT_YET: { label: 'Not yet', tone: 'warn' },
  VERIFICATION_REQUIRED: { label: 'Verification required', tone: 'warn' },
} as const;

function CheckRow({ c, neutral }: { c: RuleCheck; neutral?: boolean }) {
  const { colors } = useTheme();
  const mark = neutral ? '•' : c.met ? '✓' : '✕';
  const color = neutral ? colors.textMuted : c.met ? colors.ok : colors.danger;
  return (
    <View style={styles.checkRow} accessible accessibilityLabel={`${c.label}: ${neutral ? '' : c.met ? 'met' : 'not met'}`}>
      <Text style={{ color, fontWeight: '800', width: 20 }}>{mark}</Text>
      <View style={{ flex: 1, gap: 2 }}>
        <Text>{c.label}</Text>
        {c.unit === 'months' ? (
          <>
            <Text muted variant="caption">{fmtMonths(c.actual)} of {fmtMonths(c.required)}</Text>
            <ProgressBar value={c.actual} max={c.required} tone={c.met ? 'ok' : 'info'} />
          </>
        ) : null}
      </View>
    </View>
  );
}

export function PathwayCard({ result }: { result: PathwayResult }) {
  const { colors } = useTheme();
  const o = OUTCOME[result.outcome];
  const r = result.rule;
  return (
    <Card title={r.title} right={<Badge label={o.label} tone={o.tone} />}>
      <Text>{result.reason}</Text>
      {result.prerequisite ? <CheckRow c={result.prerequisite} /> : null}
      {result.checks.map((c) => <CheckRow key={c.id} c={c} />)}
      {result.routes.map((route) => (
        <View key={route.id} style={{ gap: 4 }}>
          <Text style={{ fontWeight: '700' }}>
            {route.label}
            {!route.verified ? ' (not verified)' : !route.countable ? ' (includes time the app cannot count)' : ''}
          </Text>
          {route.checks.map((c) => <CheckRow key={c.id} c={c} neutral={!route.verified || !route.countable} />)}
        </View>
      ))}
      {result.warnings.map((w) => (
        <Text key={w} variant="caption" style={{ color: colors.warn }}>⚠︎ {w}</Text>
      ))}
      {result.confirmations.length ? (
        <View style={{ gap: 2 }}>
          <Text style={{ fontWeight: '700' }}>Confirm with your MMD</Text>
          {result.confirmations.map((c) => <Text key={c} muted variant="caption">• {c}</Text>)}
        </View>
      ) : null}
      <Text muted variant="caption">
        {r.authority}, {r.reference}. {r.status === 'VERIFIED' ? `Last verified ${r.lastVerified}.` : 'Not verified.'}
      </Text>
      {r.sourceUrl ? (
        <Text variant="caption" style={{ color: colors.primary }} accessibilityRole="link" onPress={() => Linking.openURL(r.sourceUrl!)}>
          Official source
        </Text>
      ) : null}
    </Card>
  );
}
