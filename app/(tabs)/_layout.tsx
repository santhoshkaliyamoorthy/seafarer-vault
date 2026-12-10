import { Redirect, Tabs } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useEffect, useState } from 'react';
import type { ColorValue } from 'react-native';

import { useClientOnlyValue } from '@/components/useClientOnlyValue';
import { getProfile } from '@/src/data/repositories/profileRepo';
import { Skeleton } from '@/src/ui/components';
import { useTheme } from '@/src/ui/theme';

function icon(name: SymbolViewProps['name']) {
  return function TabIcon({ color }: { color: ColorValue }) {
    return <SymbolView name={name} tintColor={color} size={24} />;
  };
}

export default function TabLayout() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [state, setState] = useState<'loading' | 'onboard' | 'ready'>('loading');
  const headerShown = useClientOnlyValue(false, true);

  useEffect(() => {
    getProfile(db).then((p) => setState(p?.onboarding_completed_at ? 'ready' : 'onboard'));
  }, [db]);

  if (state === 'loading') return <Skeleton />;
  if (state === 'onboard') return <Redirect href="/onboarding" />;

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        headerStyle: { backgroundColor: colors.navy },
        headerTintColor: '#FFFFFF',
        headerShown,
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon({ ios: 'house', android: 'home', web: 'home' }) }} />
      <Tabs.Screen name="vault" options={{ title: 'Vault', tabBarIcon: icon({ ios: 'lock.doc', android: 'folder', web: 'folder' }) }} />
      <Tabs.Screen name="sea-time" options={{ title: 'Sea-Time', tabBarIcon: icon({ ios: 'ferry', android: 'directions_boat', web: 'directions_boat' }) }} />
      <Tabs.Screen name="career" options={{ title: 'Career', tabBarIcon: icon({ ios: 'chart.line.uptrend.xyaxis', android: 'trending_up', web: 'trending_up' }) }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: icon({ ios: 'gearshape', android: 'settings', web: 'settings' }) }} />
    </Tabs>
  );
}
