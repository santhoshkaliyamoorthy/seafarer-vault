/**
 * Covers the app with a lock screen when App lock is on: at launch, and when
 * the app returns after `autoLockSeconds` in the background. Also applies the
 * privacy screen setting.
 */
import * as ScreenCapture from 'expo-screen-capture';
import { useSQLiteContext } from 'expo-sqlite';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, TextInput, View } from 'react-native';

import { getSettings } from '@/src/data/repositories/settingsRepo';
import { shouldLock } from '@/src/security/lock';
import { biometricsAvailable, checkPin, hasPin, unlockWithBiometrics } from '@/src/security/lockStore';

import { Button, Text } from './components';
import { spacing, useTheme } from './theme';

export function LockGate({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [locked, setLocked] = useState<boolean | null>(null);
  const [bio, setBio] = useState(false);
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const bgAt = useRef<number | null>(null);
  const cfg = useRef({ appLock: false, autoLockSeconds: 60 });

  const tryBiometrics = useCallback(async () => {
    if (await unlockWithBiometrics()) {
      setLocked(false);
      setPin('');
      setMsg(null);
    }
  }, []);

  const refresh = useCallback(async () => {
    const s = await getSettings(db);
    const enabled = s.appLock && (await hasPin());
    cfg.current = { appLock: enabled, autoLockSeconds: s.autoLockSeconds };
    if (s.privacyScreen) {
      if (Platform.OS === 'android') await ScreenCapture.preventScreenCaptureAsync('privacy').catch(() => undefined);
      else await ScreenCapture.enableAppSwitcherProtectionAsync(0.8).catch(() => undefined);
    } else {
      if (Platform.OS === 'android') await ScreenCapture.allowScreenCaptureAsync('privacy').catch(() => undefined);
      else await ScreenCapture.disableAppSwitcherProtectionAsync().catch(() => undefined);
    }
    return enabled;
  }, [db]);

  useEffect(() => {
    (async () => {
      const enabled = await refresh();
      setBio(await biometricsAvailable());
      setLocked(enabled);
      if (enabled) void tryBiometrics();
    })();
    const sub = AppState.addEventListener('change', async (st) => {
      if (st === 'background') bgAt.current = Date.now();
      if (st === 'active') {
        await refresh();
        if (shouldLock(cfg.current.appLock, bgAt.current, Date.now(), cfg.current.autoLockSeconds)) {
          setLocked(true);
          void tryBiometrics();
        }
        bgAt.current = null;
      }
    });
    return () => sub.remove();
  }, [refresh, tryBiometrics]);

  async function submitPin() {
    const r = await checkPin(pin);
    setPin('');
    if (r.ok) {
      setLocked(false);
      setMsg(null);
    } else {
      setMsg(r.waitMs > 0 ? `Too many attempts. Try again in ${Math.ceil(r.waitMs / 1000)} seconds.` : 'Wrong PIN.');
    }
  }

  if (locked === null) return null;
  return (
    <>
      {children}
      {locked ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background, justifyContent: 'center', padding: spacing.xl, gap: spacing.lg }]} accessibilityViewIsModal>
          <Text variant="title" accessibilityRole="header" style={{ textAlign: 'center' }}>SeafarerVault is locked</Text>
          {bio ? <Button label="Unlock with biometrics" onPress={tryBiometrics} /> : null}
          <TextInput
            value={pin}
            onChangeText={(t) => setPin(t.replace(/\D/g, '').slice(0, 8))}
            onSubmitEditing={submitPin}
            keyboardType="number-pad"
            secureTextEntry
            placeholder="PIN"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="PIN"
            style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: spacing.md, fontSize: 22, color: colors.text, textAlign: 'center', minHeight: 56 }}
          />
          <Button label="Unlock with PIN" kind="secondary" onPress={submitPin} disabled={pin.length < 4} />
          {msg ? <Text style={{ color: colors.danger, textAlign: 'center' }} accessibilityRole="alert">{msg}</Text> : null}
          <Text muted variant="caption" style={{ textAlign: 'center' }}>
            Forgot your PIN? There is no reset that keeps your data, because your data is only on this phone. Restore from a backup after reinstalling.
          </Text>
        </View>
      ) : null}
    </>
  );
}
