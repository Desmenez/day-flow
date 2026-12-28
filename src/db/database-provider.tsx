import { useCallback, useEffect, useState, type ReactNode } from 'react';

import { db } from './client';
import { migrateDatabase } from './migrate';

type State = { status: 'loading' } | { status: 'ready' } | { status: 'error'; error: unknown };

type DatabaseProviderProps = {
  children: ReactNode;
  loading: ReactNode;
  renderError: (retry: () => void) => ReactNode;
};

/** Holds back the app until migrations finish, so screens can assume the tables exist. */
export function DatabaseProvider({ children, loading, renderError }: DatabaseProviderProps) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    migrateDatabase(db).then(
      () => active && setState({ status: 'ready' }),
      (error: unknown) => {
        console.error('Database migration failed', error);
        if (active) setState({ status: 'error', error });
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((count) => count + 1);
  }, []);

  if (state.status === 'loading') return loading;
  if (state.status === 'error') return renderError(retry);
  return children;
}
