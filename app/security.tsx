import { router, Stack } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, ScrollView } from 'react-native';

import { setSetting } from '@/src/data/repositories/settingsRepo';
import { useAppData } from '@/src/data/useAppData';
import { todayIso } from '@/src/domain/expiry';
import { dbEncryptionStatus } from '@/src/security/dbEncryption';
import { validPin } from '@/src/security/lock';
import { biometricsAvailable, clearPin, hasPin, setPin } from '@/src/security/lockStore';
import { checkPassphrase, createBackup, inspectBackup, restoreBackup } from '@/src/services/backup/backup';
import { nativeBackupDeps, pickBackupFile, shareBackupFile } from '@/src/services/backup/nativeBackup';
import { Badge, Button, Card, Screen, Segmented, styles, Text } from '@/src/ui/components';
import { Field } from '@/src/ui/form';
import { useTheme } from '@/src/ui/theme';

type OnOff = 'on' | 'off';

export default function Security() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { data, reload } = useAppData();
  const s = data.settings;
  const enc = dbEncryptionStatus();
  const [pinSet, setPinSet] = useState(false);
  const [bio, setBio] = useState(false);
  const [pin1, setPin1] = useState('');
  const [pin2, setPin2] = useState('');
  const [pass1, setPass1] = useState('');
  const [pass2, setPass2] = useState('');
  const [restorePass, setRestorePass] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);

  useEffect(() => {
    hasPin().then(setPinSet);
    biometricsAvailable().then(setBio);
  }, []);

  async function savePin() {
    const p = validPin(pin1);
    if (p) return setMsg({ text: p, error: true });
    if (pin1 !== pin2) return setMsg({ text: 'The PINs do not match.', error: true });
    await setPin(pin1);
    await setSetting(db, 'appLock', true);
    setPin1(''); setPin2(''); setPinSet(true);
    setMsg({ text: 'App lock is on.' });
    await reload();
  }

  async function setLock(v: OnOff) {
    if (v === 'on' && !pinSet) return setMsg({ text: 'Set a PIN first. It is the fallback when biometrics are unavailable.', error: true });
    if (v === 'off') await clearPin().then(() => setPinSet(false));
    await setSetting(db, 'appLock', v === 'on');
    await reload();
  }

  async function backup() {
    const p = checkPassphrase(pass1);
    if (p) return setMsg({ text: p, error: true });
    if (pass1 !== pass2) return setMsg({ text: 'The passphrases do not match.', error: true });
    setBusy('backup'); setMsg(null);
    try {
      const r = await createBackup(nativeBackupDeps(db), pass1);
      await shareBackupFile(r.bytes, todayIso());
      setMsg({ text: `Backup created: ${r.documents} documents and ${r.files} files. Keep the passphrase safe; without it the backup cannot be opened.` });
      setPass1(''); setPass2('');
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : String(e), error: true });
    } finally {
      setBusy(null);
    }
  }

  async function restore() {
    setMsg(null);
    let bytes: Uint8Array | null;
    try {
      bytes = await pickBackupFile();
      if (!bytes) return;
      const info = inspectBackup(bytes);
      const b = bytes;
      Alert.alert(
        'Replace everything with this backup?',
        `Backup from ${info.createdAt.slice(0, 10)} with ${info.files} files. Everything currently in SeafarerVault on this phone will be replaced. This cannot be undone.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Replace', style: 'destructive', onPress: async () => {
              setBusy('restore');
              try {
                const r = await restoreBackup(nativeBackupDeps(db), b, restorePass);
                setRestorePass('');
                setMsg({ text: `Restored ${r.documents} documents and ${r.files} files.` });
                await reload();
                router.replace('/');
              } catch (e) {
                setMsg({ text: e instanceof Error ? e.message : String(e), error: true });
              } finally {
                setBusy(null);
              }
            },
          },
        ],
      );
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : String(e), error: true });
    }
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Security and backup' }} />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {msg ? <Text style={{ color: msg.error ? colors.danger : colors.ok }} accessibilityRole="alert">{msg.text}</Text> : null}

        <Card title="Encryption" right={<Badge label={enc.status === 'ENCRYPTED' ? 'On' : 'Not available'} tone={enc.status === 'ENCRYPTED' ? 'ok' : 'warn'} />}>
          <Text muted variant="caption">
            {enc.status === 'ENCRYPTED'
              ? `Your database is encrypted with SQLCipher ${enc.cipherVersion}. Document files are encrypted with AES-256-GCM. Keys are kept in this phone's secure storage.`
              : 'This build does not include database encryption (for example, Expo Go). Document files are still encrypted. Release builds always include it.'}
          </Text>
        </Card>

        <Card title="App lock">
          <Segmented<OnOff> label="App lock" value={s.appLock && pinSet ? 'on' : 'off'} onChange={setLock} options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]} />
          {!pinSet ? (
            <>
              <Field label="New PIN (4 to 8 digits)" value={pin1} onChangeText={(t) => setPin1(t.replace(/\D/g, ''))} keyboardType="number-pad" secureTextEntry maxLength={8} />
              <Field label="Repeat PIN" value={pin2} onChangeText={(t) => setPin2(t.replace(/\D/g, ''))} keyboardType="number-pad" secureTextEntry maxLength={8} />
              <Button label="Set PIN and turn on app lock" onPress={savePin} disabled={pin1.length < 4} />
            </>
          ) : null}
          <Segmented<string>
            label="Lock after"
            value={String(s.autoLockSeconds)}
            onChange={async (v) => { await setSetting(db, 'autoLockSeconds', Number(v)); await reload(); }}
            options={[{ value: '0', label: 'Immediately' }, { value: '60', label: '1 min' }, { value: '300', label: '5 min' }]}
          />
          <Text muted variant="caption">
            {bio ? 'Face ID or fingerprint unlocks the app; the PIN is the fallback.' : 'Biometrics are not set up on this phone, so the PIN unlocks the app.'} After 5 wrong
            PINs you wait 30 seconds, doubling each time.
          </Text>
        </Card>

        <Card title="Privacy screen">
          <Segmented<OnOff> label="Privacy screen" value={s.privacyScreen ? 'on' : 'off'} onChange={async (v) => { await setSetting(db, 'privacyScreen', v === 'on'); await reload(); }} options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]} />
          <Text muted variant="caption">Hides SeafarerVault in the app switcher. On Android it also blocks screenshots and screen recording. Takes effect the next time you open the app.</Text>
        </Card>

        <Card title="Encrypted backup">
          <Text muted variant="caption">
            Makes one file with everything in the vault, encrypted with your passphrase. Save it somewhere safe, like your own cloud drive. SeafarerVault never sees
            your passphrase and cannot recover it.
          </Text>
          <Field label="Passphrase (10 characters or more)" value={pass1} onChangeText={setPass1} secureTextEntry autoCapitalize="none" autoCorrect={false} />
          <Field label="Repeat passphrase" value={pass2} onChangeText={setPass2} secureTextEntry autoCapitalize="none" autoCorrect={false} />
          <Button label={busy === 'backup' ? 'Creating backup…' : 'Create backup'} onPress={backup} disabled={!!busy || pass1.length === 0} />
        </Card>

        <Card title="Restore">
          <Field label="Backup passphrase" value={restorePass} onChangeText={setRestorePass} secureTextEntry autoCapitalize="none" autoCorrect={false} />
          <Button kind="secondary" label={busy === 'restore' ? 'Restoring…' : 'Choose backup file and restore'} onPress={restore} disabled={!!busy || restorePass.length === 0} />
          <Text muted variant="caption">Restoring replaces everything on this phone. A wrong passphrase or damaged file changes nothing.</Text>
        </Card>
      </ScrollView>
    </Screen>
  );
}
