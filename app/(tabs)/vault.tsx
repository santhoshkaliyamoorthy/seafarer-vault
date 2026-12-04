import { useMemo } from 'react';
import { ActivityIndicator, SectionList, View as RNView } from 'react-native';

import { Text } from '@/components/Themed';
import type { DocumentCategory, DocumentRow } from '@/src/db/mappers';
import { useAppData } from '@/src/db/useAppData';
import { expiryStatus, todayIso } from '@/src/lib/expiry';
import { expiryBadge, styles } from '@/src/ui/components';

const CATEGORY_LABELS: Record<DocumentCategory, string> = {
  COC: 'Certificates of Competency',
  CDC: 'CDC',
  PASSPORT: 'Passport',
  VISA: 'Visas',
  MEDICAL: 'Medical',
  DCE: 'Dangerous Cargo Endorsements',
  STCW_COURSE: 'STCW courses',
  OTHER: 'Other',
};

export default function VaultScreen() {
  const { data, loading } = useAppData();
  const asOf = todayIso();

  const sections = useMemo(() => {
    const groups = new Map<DocumentCategory, DocumentRow[]>();
    for (const d of data.documents) groups.set(d.category, [...(groups.get(d.category) ?? []), d]);
    return (Object.keys(CATEGORY_LABELS) as DocumentCategory[])
      .filter((c) => groups.has(c))
      .map((c) => ({ title: CATEGORY_LABELS[c], data: groups.get(c)! }));
  }, [data.documents]);

  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} />;

  return (
    <SectionList
      sections={sections}
      keyExtractor={(d) => d.id}
      contentContainerStyle={{ padding: 16 }}
      renderSectionHeader={({ section }) => <Text style={{ fontWeight: '700', marginTop: 16, marginBottom: 4 }}>{section.title}</Text>}
      renderItem={({ item }) => {
        const e = expiryStatus(item.expiry_date, asOf);
        return (
          <RNView style={[styles.row, { paddingVertical: 8 }]}>
            <RNView style={{ flex: 1 }}>
              <Text>{item.title}</Text>
              <Text style={styles.muted}>
                {[item.number, item.issuing_authority, item.issue_date && `issued ${item.issue_date}`].filter(Boolean).join(' · ')}
              </Text>
            </RNView>
            {expiryBadge(e.status, e.daysLeft)}
          </RNView>
        );
      }}
      ListFooterComponent={<Text style={[styles.muted, { marginTop: 16 }]}>Scanning and PDF attachments come in a later step.</Text>}
    />
  );
}
