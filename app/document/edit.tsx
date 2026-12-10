import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import { getDocument, updateDocument, type DocumentInput } from '@/src/data/repositories/documentsRepo';
import { DocumentForm } from '@/src/ui/DocumentForm';
import { Screen, Skeleton } from '@/src/ui/components';

export default function EditDocument() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [initial, setInitial] = useState<DocumentInput | null>(null);

  useEffect(() => {
    getDocument(db, id).then((d) => d && setInitial(d));
  }, [db, id]);

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Edit document' }} />
      {initial ? (
        <DocumentForm
          initial={initial}
          submitLabel="Save changes"
          onSubmit={async (d) => {
            await updateDocument(db, id, d);
            router.back();
          }}
        />
      ) : (
        <Skeleton />
      )}
    </Screen>
  );
}
