import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import type { Option } from '@/src/domain/profile/options';

import { Text } from './components';
import { font, minTouch, radius, spacing, useTheme } from './theme';

export function Field({ label, hint, ...input }: TextInputProps & { label: string; hint?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: spacing.xs }}>
      <Text style={{ fontWeight: '600' }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        testID={label}
        accessibilityHint={hint}
        placeholderTextColor={colors.textMuted}
        maxFontSizeMultiplier={2}
        style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }]}
        {...input}
      />
      {hint ? (
        <Text muted variant="caption">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

export function Choices<T extends string>({ label, options, value, onChange }: { label: string; options: Option<T>[]; value: T | null | undefined; onChange: (v: T) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: spacing.xs }} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Text style={{ fontWeight: '600' }}>{label}</Text>
      <View style={styles.wrap}>
        {options.map((o) => {
          const active = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              style={[styles.chip, { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary : colors.surface }]}>
              <Text style={{ color: active ? colors.onPrimary : colors.text, fontWeight: active ? '700' : '400' }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: minTouch, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.md, fontSize: font.body },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minHeight: 40, borderWidth: 1.5, borderRadius: radius.pill, paddingHorizontal: spacing.md, justifyContent: 'center' },
});
