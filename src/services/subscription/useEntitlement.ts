import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';

import { canUse, type EntitlementState, type Feature } from '@/src/domain/subscription/entitlements';

import { refreshEntitlement, subscriptionsConfigured } from './revenuecat';

export function useEntitlement() {
  const db = useSQLiteContext();
  const [state, setState] = useState<EntitlementState | null>(subscriptionsConfigured ? null : { configured: false, proActive: false, expiresAt: null, lastVerifiedAt: null });
  useFocusEffect(
    useCallback(() => {
      if (subscriptionsConfigured) refreshEntitlement(db).then(setState);
    }, [db]),
  );
  return {
    ready: state !== null,
    state,
    can: (f: Feature) => (state ? canUse(f, state, new Date()) : false),
  };
}
