import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';

import type { DocumentRow, JoiningPackRow, ProfileRow, SeaServiceLogRow } from './mappers';

export interface AppData {
  profile: ProfileRow | null;
  documents: DocumentRow[];
  logs: SeaServiceLogRow[];
  packs: JoiningPackRow[];
}

const EMPTY: AppData = { profile: null, documents: [], logs: [], packs: [] };

/** Loads all four tables and reloads whenever the screen gains focus. */
export function useAppData(): { data: AppData; loading: boolean; reload: () => Promise<void> } {
  const db = useSQLiteContext();
  const [data, setData] = useState<AppData>(EMPTY);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const [profile, documents, logs, packs] = await Promise.all([
      db.getFirstAsync<ProfileRow>('SELECT * FROM seafarer_profile WHERE id = 1'),
      db.getAllAsync<DocumentRow>('SELECT * FROM documents ORDER BY category, title'),
      db.getAllAsync<SeaServiceLogRow>('SELECT * FROM sea_service_logs ORDER BY sign_on DESC'),
      db.getAllAsync<JoiningPackRow>('SELECT * FROM joining_packs ORDER BY joining_date'),
    ]);
    setData({ profile, documents, logs, packs });
    setLoading(false);
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  return { data, loading, reload };
}
