
import { useCallback, useEffect, useState } from 'react';

import {
  getDashboardSummary,
  DashboardSummary,
} from '../services/dashboard.service';

export function useAppData() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const summary = await getDashboardSummary();

      setData(summary);
    } catch (err) {
      console.error('Erreur chargement Dashboard:', err);

      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger les données.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return {
    data,
    loading,
    error,
    refresh,
  };
}
