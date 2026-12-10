import { File } from 'expo-file-system';
import { router, Stack } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { getProfile } from '@/src/data/repositories/profileRepo';
import { nativeRecognizer, nativeScanner } from '@/src/services/ocr/native';
import { ScannerUnavailableError } from '@/src/services/ocr/ports';
import { pagesAlreadyStored, saveScannedService } from '@/src/services/ocr/saveScannedService';
import { MAX_SCAN_PAGES, runScan, type ScanResult } from '@/src/services/ocr/scanFlow';
import { vaultService } from '@/src/services/vault';
import { Badge, Button, Card, Screen, Skeleton, Text } from '@/src/ui/components';
import { emptyService, ServiceForm, type ServiceFormValue } from '@/src/ui/ServiceForm';
import { spacing, useTheme } from '@/src/ui/theme';
import { ProGate } from '@/src/ui/ProGate';

const readBytes = (uri: string) => new File(uri).bytes();

function deleteScanFiles(uris: string[]) {
  for (const u of uris) {
    try {
      const f = new File(u);
      if (f.exists) f.delete();
    } catch {
      // cache files the OS already removed
    }
  }
}

function ScanServiceInner() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [base, setBase] = useState<ServiceFormValue | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [already, setAlready] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uris, setUris] = useState<string[]>([]);

  useEffect(() => {
    getProfile(db).then((p) => setBase(emptyService(p?.department ?? 'DECK', p?.administration ?? 'IN_DGS')));
  }, [db]);
  // Scanned images live in the app cache only until the user saves or leaves.
  useEffect(() => () => deleteScanFiles(uris), [uris]);

  async function scan() {
    if (!base) return;
    setError(null);
    setBusy(true);
    try {
      const seen: string[] = [];
      const r = await runScan(
        {
          scanner: { scan: async (n) => { const p = await nativeScanner.scan(n); p?.forEach((x) => seen.push(x.uri)); return p; } },
          recognizer: nativeRecognizer,
          readBytes,
        },
        base,
      );
      setUris(seen);
      if (r) {
        setResult(r);
        setAlready(await pagesAlreadyStored(vaultService(db), r.pages));
      }
    } catch (e) {
      setError(e instanceof ScannerUnavailableError ? e.message : `The scan failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  }

  if (!base) return <Skeleton />;

  if (!result) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Scan CDC pages' }} />
        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}>
          <Card title="Scan a CDC page or sea-service letter">
            <Text>
              Photograph up to {MAX_SCAN_PAGES} pages for one contract. The app reads the text on your phone and fills in what it can.
              You check every field before anything is saved.
            </Text>
            <Text muted variant="caption">
              Text is read on this device. Nothing is uploaded. The pages are kept, encrypted, as evidence for the contract.
            </Text>
          </Card>
          {error ? <Text style={{ color: colors.danger }} accessibilityRole="alert">{error}</Text> : null}
          <Button label={busy ? 'Reading pages…' : 'Start scanning'} onPress={scan} disabled={busy} />
          <Button label="Enter by hand instead" kind="secondary" onPress={() => router.replace('/service/new')} />
        </ScrollView>
      </Screen>
    );
  }

  const { draft } = result;
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Check scanned details' }} />
      <ServiceForm
        initial={{ vessel: draft.vessel, service: draft.service }}
        notes={draft.notes}
        submitLabel="I have checked these details. Save"
        header={
          <View style={{ gap: spacing.sm }}>
            <Card title="Review before saving" right={<Badge label={`${draft.filled} fields read`} tone={draft.filled ? 'info' : 'warn'} />}>
              <Text>
                {result.noText
                  ? 'No text could be read from these pages. Enter the details yourself; the pages will still be kept as evidence.'
                  : 'Compare each field with your CDC. Blank fields could not be read with certainty and were not guessed.'}
              </Text>
              {draft.warnings.map((w) => (
                <Text key={w} muted variant="caption">• {w}</Text>
              ))}
              {already.length ? (
                <Text style={{ color: colors.warn }} variant="caption">
                  These pages are already stored with: {already.join(', ')}. Check this is not a contract you have already added.
                </Text>
              ) : null}
            </Card>
          </View>
        }
        onSubmit={async ({ vessel, service }) => {
          await saveScannedService(db, vaultService(db), vessel, service, result.pages);
          router.back();
        }}
      />
    </Screen>
  );
}

export default function ScanService() {
  return (
    <ProGate feature="OCR_SCAN" title="Scanning">
      <ScanServiceInner />
    </ProGate>
  );
}
