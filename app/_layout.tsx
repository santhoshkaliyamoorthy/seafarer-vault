import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import 'react-native-reanimated';

import { syncRulePack } from '@/src/data/repositories/rulesRepo';
import { DATABASE_NAME, migrateDbIfNeeded } from '@/src/data/schema';
import { RULE_PACKS } from '@/src/domain/rules/pathways';
import { applyDbKey, encryptExistingDatabase, getOrCreateDbKeyHex } from '@/src/security/dbEncryption';
import { wipePlaintextCache } from '@/src/services/expoBlobStore';
import { LockGate } from '@/src/ui/LockGate';
import { darkColors, lightColors, useTheme } from '@/src/ui/theme';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  anchor: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  // Database key from the Keychain/Keystore; an older unencrypted database is converted first.
  const [dbKey, setDbKey] = useState<string | null>(null);
  useEffect(() => {
    (async () => {
      const hex = await getOrCreateDbKeyHex();
      await encryptExistingDatabase(DATABASE_NAME, hex).catch(() => 'UNAVAILABLE');
      setDbKey(hex);
    })();
  }, []);

  useEffect(() => {
    if (loaded && dbKey) SplashScreen.hideAsync();
  }, [loaded, dbKey]);

  // Decrypted temp files (shares) never outlive the session: wipe at launch and on background.
  useEffect(() => {
    wipePlaintextCache();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') wipePlaintextCache();
    });
    return () => sub.remove();
  }, []);

  if (!loaded || !dbKey) return null;

  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={(db) => initDatabase(db, dbKey)}>
      <LockGate>
        <RootLayoutNav />
      </LockGate>
    </SQLiteProvider>
  );
}

async function initDatabase(db: SQLiteDatabase, keyHex: string) {
  await applyDbKey(db, keyHex); // must be the first statement
  await migrateDbIfNeeded(db);
  for (const pack of Object.values(RULE_PACKS)) await syncRulePack(db, pack);
}

function RootLayoutNav() {
  const { scheme } = useTheme();
  const c = scheme === 'dark' ? darkColors : lightColors;
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, primary: c.primary, background: c.background, card: c.surface, text: c.text, border: c.border },
  };

  return (
    <ThemeProvider value={navTheme}>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
      </Stack>
    </ThemeProvider>
  );
}
