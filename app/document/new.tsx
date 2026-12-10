import { router, Stack } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { addDocument } from '@/src/data/repositories/documentsRepo';
import { DocumentForm } from '@/src/ui/DocumentForm';
import { Screen } from '@/src/ui/components';

export default function NewDocument() {
  const db = useSQLiteContext();
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Add document' }} />
      <DocumentForm
        submitLabel="Save document"
        onSubmit={async (d) => {
          const id = await addDocument(db, d);
          router.replace({ pathname: '/document/[id]', params: { id } });
        }}
      />
    </Screen>
  );
}
