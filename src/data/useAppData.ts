import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';

import { listDocuments } from './repositories/documentsRepo';
import { getProfile } from './repositories/profileRepo';
import { listSeaService } from './repositories/seaServiceRepo';
import { DEFAULT_SETTINGS, getSettings, type AppSettings } from './repositories/settingsRepo';
import type { SeafarerDocumentRow, SeaServiceWithVessel, UserProfileRow } from './types';

export interface AppData {
  profile: UserProfileRow | null;
  settings: AppSettings;
  documents: SeafarerDocumentRow[];
  service: SeaServiceWithVessel[];
}

const EMPTY: AppData = { profile: null, settings: DEFAULT_SETTINGS, documents: [], service: [] };

/** Loads what the tabs need and reloads whenever the screen gains focus. */
export function useAppData(): { data: AppData; loading: boolean; error: Error | null; reload: () => Promise<void> } {
  const db = useSQLiteContext();
  const [data, setData] = useState<AppData>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const reload = useCallback(async () => {
    try {
      const [profile, settings, documents, service] = await Promise.all([getProfile(db), getSettings(db), listDocuments(db), listSeaService(db)]);
      setData({ profile, settings, documents, service });
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e : new Error(String(e)));
    } finally {
      setLoading(false);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  return { data, loading, error, reload };
}
