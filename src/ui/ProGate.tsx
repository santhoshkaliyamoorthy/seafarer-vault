import { router } from 'expo-router';
import type { ReactNode } from 'react';

import type { Feature } from '@/src/domain/subscription/entitlements';
import { useEntitlement } from '@/src/services/subscription/useEntitlement';

import { Button, EmptyState, Screen, Skeleton } from './components';

/** Shows children when the feature is available; otherwise an upgrade prompt. Only gates when subscriptions are configured. */
export function ProGate({ feature, title, children }: { feature: Feature; title: string; children: ReactNode }) {
  const ent = useEntitlement();
  if (!ent.ready) return <Skeleton />;
  if (ent.can(feature)) return <>{children}</>;
  return (
    <Screen>
      <EmptyState
        title={`${title} is part of Pro`}
        body="Your documents, sea time, reminders, backups and career checks stay free. Pro adds scanning, the joining pack and the renewal planner."
        action={<Button label="See Pro" onPress={() => router.push('/paywall')} />}
      />
    </Screen>
  );
}
