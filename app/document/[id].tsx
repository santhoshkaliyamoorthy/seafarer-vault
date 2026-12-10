import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Image, ScrollView, View } from 'react-native';

import {
  archiveDocument,
  getDocument,
  listRenewals,
  renewDocument,
  unarchiveDocument,
} from '@/src/data/repositories/documentsRepo';
import type { SeafarerDocumentRow } from '@/src/data/types';
import { expiryStatus, todayIso } from '@/src/domain/expiry';
import { DOCUMENT_CATEGORIES } from '@/src/domain/vault/categories';
import type { AttachmentKind, AttachmentRow } from '@/src/services/attachmentService';
import { imageDataUri, pickFromCamera, pickFromLibrary, pickPdf, shareAttachment, vaultService, type PickResult } from '@/src/services/vault';
import { Badge, Button, Card, ExpiryBadge, Screen, Skeleton, styles, Text } from '@/src/ui/components';
import { Field } from '@/src/ui/form';
import { spacing, useTheme } from '@/src/ui/theme';

type Renewal = Awaited<ReturnType<typeof listRenewals>>[number];

export default function DocumentDetail() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const svc = useMemo(() => vaultService(db), [db]);
  const [doc, setDoc] = useState<SeafarerDocumentRow | null>(null);
  const [files, setFiles] = useState<AttachmentRow[]>([]);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [renewals, setRenewals] = useState<Renewal[]>([]);
  const [renewing, setRenewing] = useState(false);
  const [renewForm, setRenewForm] = useState({ issue: '', expiry: '' });
  const [message, setMessage] = useState<{ tone: 'danger' | 'ok'; text: string } | null>(null);

  const load = useCallback(async () => {
    const d = await getDocument(db, id);
    setDoc(d);
    if (!d) return;
    const atts = await svc.list(id);
    setFiles(atts);
    setRenewals(await listRenewals(db, id));
    const p: Record<string, string> = {};
    for (const a of atts.filter((x) => x.mime.startsWith('image/'))) {
      try {
        p[a.id] = await imageDataUri(svc, a);
      } catch {
        // Shown as "cannot be read" below.
      }
    }
    setPreviews(p);
  }, [db, id, svc]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!doc) return <Skeleton />;

  const cat = DOCUMENT_CATEGORIES.find((c) => c.code === doc.category_code);
  const e = expiryStatus(doc.validity_kind === 'EXPIRES' ? doc.expiry_date : null, todayIso());

  async function attach(kind: AttachmentKind, pick: () => Promise<PickResult>) {
    setMessage(null);
    try {
      const r = await pick();
      if (!r.ok) {
        if (r.reason === 'permission') setMessage({ tone: 'danger', text: 'Camera access is off. You can turn it on in your phone settings, or pick a photo instead.' });
        return;
      }
      const dups = (await svc.findDuplicates(r.file.bytes)).filter((x) => x.document_id !== id);
      const save = async () => {
        const pageIndex = kind === 'PAGE' || kind === 'PDF' ? files.filter((f) => f.kind === kind).length : 0;
        await svc.add(id, kind, r.file.bytes, r.file.mime, pageIndex);
        setMessage({ tone: 'ok', text: 'Saved and encrypted on this phone.' });
        await load();
      };
      if (dups.length) {
        Alert.alert('Possible duplicate', `This file is already attached to: ${dups.map((x) => x.name).join(', ')}. Attach it here as well?`, [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Attach anyway', onPress: () => void save() },
        ]);
      } else {
        await save();
      }
    } catch (err) {
      setMessage({ tone: 'danger', text: err instanceof Error ? err.message : String(err) });
    }
  }

  function choosePhoto(kind: AttachmentKind) {
    Alert.alert(kind === 'BACK' ? 'Back image' : kind === 'FRONT' ? 'Front image' : 'Add page', undefined, [
      { text: 'Take photo', onPress: () => void attach(kind, pickFromCamera) },
      { text: 'Choose from photos', onPress: () => void attach(kind, pickFromLibrary) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  function confirmShare(a: AttachmentRow) {
    Alert.alert(
      'Share a sensitive document?',
      `${doc!.name} will leave SeafarerVault unencrypted, and the app you pick can keep a copy. Only share it with people you trust.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Share', onPress: () => shareAttachment(svc, a, doc!.name).catch((err) => setMessage({ tone: 'danger', text: String(err?.message ?? err) })) },
      ],
    );
  }

  function confirmRemove(a: AttachmentRow) {
    Alert.alert('Remove this file?', 'The encrypted file is deleted from this phone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: async () => { await svc.remove(a.id); await load(); } },
    ]);
  }

  function confirmDelete() {
    Alert.alert('Delete permanently?', 'The document, its files and its renewal history are deleted from this phone. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await svc.deleteDocument(id); router.back(); } },
    ]);
  }

  async function saveRenewal() {
    try {
      await renewDocument(db, id, { new_issue_date: renewForm.issue || null, new_expiry: renewForm.expiry, renewed_on: todayIso() });
      setRenewing(false);
      setRenewForm({ issue: '', expiry: '' });
      setMessage({ tone: 'ok', text: 'Renewal recorded.' });
      await load();
    } catch (err) {
      setMessage({ tone: 'danger', text: err instanceof Error ? err.message : String(err) });
    }
  }

  const row = (k: string, v: string | null | undefined) =>
    v ? (
      <View style={styles.row} key={k}>
        <Text muted>{k}</Text>
        <Text style={{ flexShrink: 1, textAlign: 'right' }}>{v}</Text>
      </View>
    ) : null;

  return (
    <Screen>
      <Stack.Screen options={{ title: doc.name }} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Card title={doc.name} right={doc.status === 'ARCHIVED' ? <Badge label="Archived" tone="muted" /> : <ExpiryBadge status={e.status} daysLeft={e.daysLeft} />}>
          {row('Category', cat?.label)}
          {row('Number', doc.number)}
          {row('Issuing authority', doc.issuing_authority)}
          {row('Issued', doc.issue_date)}
          {doc.validity_kind === 'EXPIRES' ? row('Expires', doc.expiry_date ?? 'Not entered') : row('Validity', doc.validity_kind === 'LIFETIME' ? 'Valid for life' : 'No expiry date')}
          {row('Revalidation due', doc.revalidation_due)}
          {row('Refresher due', doc.refresher_due)}
          {row('Notes', doc.notes)}
          <Button kind="secondary" label="Edit details" onPress={() => router.push({ pathname: '/document/edit', params: { id } })} />
        </Card>

        {message ? (
          <Text style={{ color: message.tone === 'danger' ? colors.danger : colors.ok }} accessibilityRole="alert">
            {message.text}
          </Text>
        ) : null}

        <Card title="Images and files">
          {files.length === 0 ? <Text muted>No images or PDFs yet. Files are encrypted on this phone.</Text> : null}
          {files.map((a) => (
            <View key={a.id} style={{ gap: spacing.xs, paddingVertical: spacing.xs }}>
              <Text style={{ fontWeight: '600' }}>
                {a.kind === 'FRONT' ? 'Front' : a.kind === 'BACK' ? 'Back' : a.kind === 'PDF' ? `PDF ${a.page_index + 1}` : `Page ${a.page_index + 1}`} ·{' '}
                {(a.byte_size / 1024).toFixed(0)} KB
              </Text>
              {a.mime.startsWith('image/') ? (
                previews[a.id] ? (
                  <Image source={{ uri: previews[a.id] }} style={{ width: '100%', aspectRatio: 1.5, borderRadius: 8 }} resizeMode="contain" accessibilityLabel={`${doc.name} ${a.kind.toLowerCase()} image`} />
                ) : (
                  <Text style={{ color: colors.danger }}>This file cannot be read. It may be damaged.</Text>
                )
              ) : null}
              <View style={[styles.row, { justifyContent: 'flex-start' }]}>
                <Button kind="ghost" label="Share" onPress={() => confirmShare(a)} />
                <Button kind="ghost" label="Remove" onPress={() => confirmRemove(a)} />
              </View>
            </View>
          ))}
          <View style={{ gap: spacing.sm }}>
            <Button kind="secondary" label={files.some((f) => f.kind === 'FRONT') ? 'Replace front image' : 'Add front image'} onPress={() => choosePhoto('FRONT')} />
            <Button kind="secondary" label={files.some((f) => f.kind === 'BACK') ? 'Replace back image' : 'Add back image'} onPress={() => choosePhoto('BACK')} />
            <Button kind="secondary" label="Attach PDF" onPress={() => void attach('PDF', pickPdf)} />
          </View>
        </Card>

        {doc.validity_kind === 'EXPIRES' ? (
          <Card title="Renewals">
            {renewals.length === 0 ? <Text muted>No renewals recorded.</Text> : null}
            {renewals.map((r) => (
              <Text key={r.id}>
                {r.renewed_on}: expiry {r.previous_expiry ?? 'not set'} → {r.new_expiry}
              </Text>
            ))}
            {renewing ? (
              <View style={{ gap: spacing.md }}>
                <Field label="New issue date (optional)" value={renewForm.issue} onChangeText={(v) => setRenewForm((x) => ({ ...x, issue: v }))} placeholder="YYYY-MM-DD" />
                <Field label="New expiry date" value={renewForm.expiry} onChangeText={(v) => setRenewForm((x) => ({ ...x, expiry: v }))} placeholder="YYYY-MM-DD" />
                <Button label="Save renewal" onPress={saveRenewal} />
                <Button kind="ghost" label="Cancel" onPress={() => setRenewing(false)} />
              </View>
            ) : (
              <Button kind="secondary" label="Record a renewal" onPress={() => setRenewing(true)} />
            )}
          </Card>
        ) : null}

        <Card>
          {doc.status === 'ACTIVE' ? (
            <Button kind="secondary" label="Archive" onPress={async () => { await archiveDocument(db, id); await load(); }} accessibilityHint="Hides it from the vault and reminders. You can restore it later." />
          ) : (
            <Button kind="secondary" label="Restore from archive" onPress={async () => { await unarchiveDocument(db, id); await load(); }} />
          )}
          <Button kind="danger" label="Delete permanently" onPress={confirmDelete} />
        </Card>
      </ScrollView>
    </Screen>
  );
}
