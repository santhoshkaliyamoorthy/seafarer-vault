import { useMemo } from 'react';
import { SectionList, View } from 'react-native';

import type { SeafarerDocumentRow } from '@/src/data/types';
import { useAppData } from '@/src/data/useAppData';
import { expiryStatus, todayIso } from '@/src/domain/expiry';
import { DOCUMENT_CATEGORIES } from '@/src/domain/vault/categories';
import { EmptyState, ExpiryBadge, Screen, Skeleton, styles, Text } from '@/src/ui/components';
import { spacing, useTheme } from '@/src/ui/theme';

export default function VaultScreen() {
  const { data, loading } = useAppData();
  const { colors } = useTheme();
  const asOf = todayIso();

  const sections = useMemo(() => {
    const byCat = new Map<string, SeafarerDocumentRow[]>();
    for (const d of data.documents) byCat.set(d.category_code, [...(byCat.get(d.category_code) ?? []), d]);
    return DOCUMENT_CATEGORIES.filter((c) => byCat.has(c.code)).map((c) => ({ title: c.label, data: byCat.get(c.code)! }));
  }, [data.documents]);

  if (loading) return <Skeleton />;

  return (
    <Screen>
      <SectionList
        sections={sections}
        keyExtractor={(d) => d.id}
        contentContainerStyle={{ padding: spacing.lg, flexGrow: 1 }}
        ListEmptyComponent={<EmptyState title="Your vault is empty" body="Adding, scanning and encrypting documents comes in the next update (Phase 3)." />}
        renderSectionHeader={({ section }) => (
          <Text style={{ fontWeight: '700', marginTop: spacing.lg, marginBottom: spacing.xs }} accessibilityRole="header">
            {section.title}
          </Text>
        )}
        renderItem={({ item }) => {
          const e = expiryStatus(item.validity_kind === 'EXPIRES' ? item.expiry_date : null, asOf);
          return (
            <View style={[styles.row, { paddingVertical: spacing.sm, borderBottomWidth: 0.5, borderBottomColor: colors.border }]}>
              <View style={{ flex: 1 }}>
                <Text>{item.name}</Text>
                <Text muted variant="caption">
                  {[item.issuing_authority, item.issue_date && `Issued ${item.issue_date}`, item.validity_kind === 'LIFETIME' ? 'Valid for life' : null]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
              <ExpiryBadge status={e.status} daysLeft={e.daysLeft} />
            </View>
          );
        }}
      />
    </Screen>
  );
}
