import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, TextInput, View } from 'react-native';

import { searchDocuments, type DocumentFilter } from '@/src/data/repositories/documentsRepo';
import type { SeafarerDocumentRow } from '@/src/data/types';
import { expiryStatus, todayIso } from '@/src/domain/expiry';
import { DOCUMENT_CATEGORIES } from '@/src/domain/vault/categories';
import { Badge, Button, EmptyState, ExpiryBadge, Screen, styles, Text } from '@/src/ui/components';
import { minTouch, radius, spacing, useTheme } from '@/src/ui/theme';

const FILTERS: { value: DocumentFilter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'EXPIRING', label: 'Expiring (90d)' },
  { value: 'EXPIRED', label: 'Expired' },
  { value: 'NO_EXPIRY', label: 'No expiry' },
  { value: 'ARCHIVED', label: 'Archived' },
];

const catLabel = (code: string) => DOCUMENT_CATEGORIES.find((c) => c.code === code)?.label ?? code;

export default function VaultScreen() {
  const db = useSQLiteContext();
  const { colors } = useTheme();
  const [text, setText] = useState('');
  const [filter, setFilter] = useState<DocumentFilter>('ALL');
  const [docs, setDocs] = useState<SeafarerDocumentRow[] | null>(null);
  const asOf = todayIso();

  const load = useCallback(async () => {
    setDocs(await searchDocuments(db, { text, filter, asOf, withinDays: 90 }));
  }, [db, text, filter, asOf]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <Screen>
      <View style={{ padding: spacing.lg, gap: spacing.sm }}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Search name, number or authority"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Search documents"
          clearButtonMode="while-editing"
          style={{ minHeight: minTouch, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, color: colors.text, backgroundColor: colors.surface }}
        />
        <FlatList
          horizontal
          data={FILTERS}
          keyExtractor={(f) => f.value}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: spacing.sm }}
          renderItem={({ item }) => {
            const active = item.value === filter;
            return (
              <Pressable
                onPress={() => setFilter(item.value)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={{ minHeight: 40, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1.5, justifyContent: 'center', borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary : colors.surface }}>
                <Text style={{ color: active ? colors.onPrimary : colors.text, fontWeight: '600' }}>{item.label}</Text>
              </Pressable>
            );
          }}
        />
      </View>

      <FlatList
        data={docs ?? []}
        keyExtractor={(d) => d.id}
        contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 96, flexGrow: 1 }}
        ListEmptyComponent={
          docs === null ? undefined : text || filter !== 'ALL' ? (
            <EmptyState title="No matches" body="Try a different search or filter." />
          ) : (
            <EmptyState title="Your vault is empty" body="Add your passport, CDC, CoC and certificates. Images and PDFs are encrypted on this phone." />
          )
        }
        renderItem={({ item }) => {
          const e = expiryStatus(item.validity_kind === 'EXPIRES' ? item.expiry_date : null, asOf);
          return (
            <Pressable
              onPress={() => router.push({ pathname: '/document/[id]', params: { id: item.id } })}
              accessibilityRole="button"
              accessibilityLabel={`${item.name}, ${catLabel(item.category_code)}`}
              style={[styles.row, { minHeight: minTouch, paddingVertical: spacing.sm, borderBottomWidth: 0.5, borderBottomColor: colors.border }]}>
              <View style={{ flex: 1 }}>
                <Text>{item.name}</Text>
                <Text muted variant="caption">
                  {catLabel(item.category_code)}
                  {item.validity_kind === 'EXPIRES' && item.expiry_date ? ` · expires ${item.expiry_date}` : item.validity_kind === 'LIFETIME' ? ' · valid for life' : ''}
                </Text>
              </View>
              {item.status === 'ARCHIVED' ? <Badge label="Archived" tone="muted" /> : <ExpiryBadge status={e.status} daysLeft={e.daysLeft} />}
            </Pressable>
          );
        }}
      />

      <View style={{ position: 'absolute', left: spacing.lg, right: spacing.lg, bottom: spacing.lg }}>
        <Button label="Add document" onPress={() => router.push('/document/new')} />
      </View>
    </Screen>
  );
}
