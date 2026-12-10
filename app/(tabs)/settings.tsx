import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Alert, ScrollView } from 'react-native';

import { setSetting } from '@/src/data/repositories/settingsRepo';
import { loadSampleData, wipeUserData } from '@/src/data/seed';
import { destroyFileKey } from '@/src/security/expoCipher';
import { wipePlaintextCache, wipeVaultFiles } from '@/src/services/expoBlobStore';
import { useAppData } from '@/src/data/useAppData';
import { clearPin } from '@/src/security/lockStore';
import { clearReminders, ensurePermission } from '@/src/services/notifications';
import { syncReminders } from '@/src/services/reminderSync';
import { rankLabel, labelOf, DEPARTMENTS, ADMINISTRATIONS } from '@/src/domain/profile/options';
import { RULES, type DurationMethod } from '@/src/domain/seatime/rules.config';
import { Button, Card, Screen, Segmented, styles, Text } from '@/src/ui/components';

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const { data, reload } = useAppData();
  const p = data.profile;

  async function setMethod(m: DurationMethod) {
    await setSetting(db, 'durationMethod', m);
    await reload();
  }

  async function setReminders(v: 'on' | 'off') {
    if (v === 'on' && !(await ensurePermission())) {
      Alert.alert('Notifications are off', 'Allow notifications for SeafarerVault in your phone settings to get expiry reminders.');
      return;
    }
    await setSetting(db, 'remindersEnabled', v === 'on');
    await syncReminders(db);
    await reload();
  }

  function confirmWipe() {
    Alert.alert(
      'Delete all data?',
      'This permanently deletes your profile, documents, images, PDFs and sea service from this phone, and destroys the encryption key. It cannot be undone, and there is no copy in the cloud.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete everything',
          style: 'destructive',
          onPress: async () => {
            await clearReminders();
            await clearPin();
            await wipeUserData(db);
            wipeVaultFiles();
            wipePlaintextCache();
            await destroyFileKey();
            router.replace('/onboarding');
          },
        },
      ],
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Card title="Profile">
          <Text>{p?.full_name ?? 'Name not set'}</Text>
          <Text muted>
            {[labelOf(DEPARTMENTS, p?.department), rankLabel(p?.current_rank), labelOf(ADMINISTRATIONS, p?.administration)].filter(Boolean).join(' · ') ||
              'Department and rank not set'}
          </Text>
          <Button kind="secondary" label="Edit profile" onPress={() => router.push('/onboarding')} />
        </Card>

        <Card title="Month counting">
          <Segmented<DurationMethod>
            label="Month counting method"
            value={data.settings.durationMethod}
            onChange={setMethod}
            options={[
              { value: 'CALENDAR', label: 'STCW calendar' },
              { value: 'FLAT_30', label: 'Flat 30-day' },
            ]}
          />
          <Text muted variant="caption">
            STCW calendar counts whole calendar months for each contract, then adds up the leftover days at 30 days to a month (STCW
            Reg. I/1; MS (STCW) Rules 2014, Rule 4(31)). Flat 30-day divides the total days by 30. Calendar days are always shown
            separately.
          </Text>
        </Card>

        <Card title="Security and backup">
          <Text muted variant="caption">Encryption status, app lock, privacy screen, and encrypted backup and restore.</Text>
          <Button kind="secondary" label="Security and backup" onPress={() => router.push('/security')} />
        </Card>

        <Card title="Expiry reminders">
          <Segmented<'on' | 'off'>
            label="Expiry reminders"
            value={data.settings.remindersEnabled ? 'on' : 'off'}
            onChange={setReminders}
            options={[
              { value: 'on', label: 'On' },
              { value: 'off', label: 'Off' },
            ]}
          />
          <Text muted variant="caption">
            Reminders {data.settings.reminderOffsets.join(', ')} days before a document expires, at 9 am. They are scheduled on this phone only and
            never show certificate numbers. Your phone may delay or drop them, so check the Home tab too.
          </Text>
          <Button kind="secondary" label="Renewals and joining" onPress={() => router.push('/planner')} />
        </Card>

        <Card title="About">
          <Text muted variant="caption">
            SeafarerVault by CLAXEAIQ PRIVATE LIMITED. Rule set {RULES.version}. Eligibility results are advisory and must be confirmed by
            your issuing administration. Not approved by or affiliated with DG Shipping or IMO.
          </Text>
        </Card>

        <Card title="Your data">
          <Text muted variant="caption">Your data is stored only on this phone. Deleting it removes it permanently.</Text>
          <Button kind="danger" label="Delete all data" onPress={confirmWipe} />
        </Card>

        {__DEV__ ? (
          <Card title="Developer">
            <Button
              kind="secondary"
              label="Load synthetic sample data"
              onPress={async () => {
                await loadSampleData(db);
                await reload();
              }}
            />
          </Card>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
