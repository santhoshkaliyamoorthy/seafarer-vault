import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';

import { deleteSeaService, getSeaService, updateSeaService } from '@/src/data/repositories/seaServiceRepo';
import { Button, Screen, Skeleton } from '@/src/ui/components';
import { ServiceForm, type ServiceFormValue } from '@/src/ui/ServiceForm';
import { spacing } from '@/src/ui/theme';

export default function EditService() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [initial, setInitial] = useState<ServiceFormValue | null>(null);

  useEffect(() => {
    getSeaService(db, id).then((r) => {
      if (!r) return;
      setInitial({
        vessel: {
          name: r.vessel_name, imo_number: r.imo_number, flag: r.flag ?? null, vessel_type: r.vessel_type, gross_tonnage: r.gross_tonnage,
          deadweight: r.deadweight ?? null, engine_power_kw: r.engine_power_kw, propulsion_type: r.propulsion_type ?? null,
        },
        service: {
          cdc_document_id: r.cdc_document_id, administration: r.administration, rank: r.rank, department: r.department, sign_on: r.sign_on,
          sign_off: r.sign_off, expected_sign_off: r.expected_sign_off, trading_area: r.trading_area, company: r.company, watchkeeping: r.watchkeeping,
          trb_status: r.trb_status, is_dgs_verified: r.is_dgs_verified, cargo_families_certified: r.cargo_families_certified,
          loading_ops: r.loading_ops, discharge_ops: r.discharge_ops, notes: r.notes,
        },
      });
    });
  }, [db, id]);

  function confirmDelete() {
    Alert.alert('Delete this contract?', 'It is removed from your sea-service record on this phone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await deleteSeaService(db, id); router.back(); } },
    ]);
  }

  if (!initial) return <Skeleton />;
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Edit sea service' }} />
      <ServiceForm
        initial={initial}
        submitLabel="Save changes"
        onSubmit={async ({ vessel, service }) => {
          await updateSeaService(db, id, vessel, service);
          router.back();
        }}
      />
      <View style={{ padding: spacing.lg }}>
        <Button kind="danger" label="Delete contract" onPress={confirmDelete} />
      </View>
    </Screen>
  );
}
