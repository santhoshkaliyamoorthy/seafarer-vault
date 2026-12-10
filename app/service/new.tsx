import { router, Stack } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import { getProfile } from '@/src/data/repositories/profileRepo';
import { addSeaService } from '@/src/data/repositories/seaServiceRepo';
import { Screen, Skeleton } from '@/src/ui/components';
import { emptyService, ServiceForm, type ServiceFormValue } from '@/src/ui/ServiceForm';

export default function NewService() {
  const db = useSQLiteContext();
  const [initial, setInitial] = useState<ServiceFormValue | null>(null);
  useEffect(() => {
    getProfile(db).then((p) => setInitial(emptyService(p?.department ?? 'DECK', p?.administration ?? 'IN_DGS')));
  }, [db]);
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Add sea service' }} />
      {initial ? (
        <ServiceForm
          initial={initial}
          submitLabel="Save contract"
          onSubmit={async ({ vessel, service }) => {
            await addSeaService(db, vessel, service);
            router.back();
          }}
        />
      ) : (
        <Skeleton />
      )}
    </Screen>
  );
}
