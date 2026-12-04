import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';

import Colors from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';
import { useClientOnlyValue } from '@/components/useClientOnlyValue';

function icon(name: SymbolViewProps['name']) {
  return function TabIcon({ color }: { color: ColorValue }) {
    return <SymbolView name={name} tintColor={color} size={26} />;
  };
}

export default function TabLayout() {
  const colorScheme = useColorScheme();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors[colorScheme].tint,
        // Disable the static render of the header on web to prevent a hydration error.
        headerShown: useClientOnlyValue(false, true),
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: 'Dashboard', tabBarIcon: icon({ ios: 'gauge.with.needle', android: 'dashboard', web: 'dashboard' }) }}
      />
      <Tabs.Screen
        name="vault"
        options={{ title: 'Vault', tabBarIcon: icon({ ios: 'lock.doc', android: 'folder', web: 'folder' }) }}
      />
      <Tabs.Screen
        name="sea-time"
        options={{ title: 'Sea Time', tabBarIcon: icon({ ios: 'ferry', android: 'directions_boat', web: 'directions_boat' }) }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: 'Settings', tabBarIcon: icon({ ios: 'gearshape', android: 'settings', web: 'settings' }) }}
      />
    </Tabs>
  );
}
