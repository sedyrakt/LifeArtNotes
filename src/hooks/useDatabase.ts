
/**
 * LIFE'S ART NOTES
 * Database Initialization Hook
 */

import { useEffect, useState } from 'react';

import { getDatabase } from '../database';

/* =====================================================
   DATABASE STATE
===================================================== */

interface DatabaseState {
  isReady: boolean;
  error: string | null;
}

/* =====================================================
   DATABASE HOOK
===================================================== */

export function useDatabase(): DatabaseState {
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    async function prepareDatabase(): Promise<void> {
      try {
        // Open and initialize SQLite database
        await getDatabase();

        if (!mounted) {
          return;
        }

        setIsReady(true);
        setError(null);

      } catch (err) {
        console.error(
          'Database initialization failed:',
          err
        );

        if (!mounted) {
          return;
        }

        setIsReady(false);

        setError(
          err instanceof Error
            ? err.message
            : 'Tsy afaka nanokatra ny base de données.'
        );
      }
    }

    prepareDatabase();

    return () => {
      mounted = false;
    };
  }, []);

  return {
    isReady,
    error,
  };
}
