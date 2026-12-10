import { useColorScheme } from 'react-native';

/**
 * Design tokens. Colours meet WCAG AA (4.5:1) for body text on their
 * background in each mode. Status colours are never the only signal: every
 * status also has a text label.
 */
const base = {
  navy: '#0B1F3A',
  ocean: '#1565C0',
  teal: '#00796B',
  white: '#FFFFFF',
};

export const lightColors = {
  ...base,
  background: '#F5F7FA',
  surface: '#FFFFFF',
  surfaceAlt: '#E8EEF5',
  text: '#0B1F3A',
  textMuted: '#4A5768',
  border: '#D0D7E2',
  primary: base.ocean,
  onPrimary: '#FFFFFF',
  accent: base.teal,
  ok: '#1B7F3B',
  warn: '#A15C00',
  danger: '#C62828',
  info: base.ocean,
  track: '#D9E1EC',
};

export const darkColors: typeof lightColors = {
  ...base,
  background: '#07121F',
  surface: '#0F2238',
  surfaceAlt: '#16304D',
  text: '#F1F5FA',
  textMuted: '#A9B6C7',
  border: '#24405F',
  primary: '#64A8F0',
  onPrimary: '#07121F',
  accent: '#4DB6AC',
  ok: '#5CC981',
  warn: '#F5B342',
  danger: '#FF7A7A',
  info: '#64A8F0',
  track: '#24405F',
};

export type Colors = typeof lightColors;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 6, md: 10, lg: 16, pill: 999 } as const;
export const font = {
  caption: 12,
  body: 15,
  bodyLarge: 17,
  title: 20,
  display: 30,
} as const;
/** Minimum touch target (Apple HIG 44pt, Material 48dp). */
export const minTouch = 48;

export function useTheme(): { colors: Colors; scheme: 'light' | 'dark' } {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return { colors: scheme === 'dark' ? darkColors : lightColors, scheme };
}
