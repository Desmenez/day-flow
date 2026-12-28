import { addDatabaseChangeListener } from 'expo-sqlite';
import { useMemo, useSyncExternalStore } from 'react';

let version = 0;
let pending: ReturnType<typeof setTimeout> | undefined;
const subscribers = new Set<() => void>();

// One event arrives per changed row, some before the transaction commits.
// Waiting for the current work to finish gives one update with the final data.
function handleChange() {
  pending ??= setTimeout(() => {
    pending = undefined;
    version += 1;
    subscribers.forEach((notify) => notify());
  }, 0);
}

let subscription: ReturnType<typeof addDatabaseChangeListener> | undefined;

function subscribe(notify: () => void) {
  subscription ??= addDatabaseChangeListener(handleChange);
  subscribers.add(notify);
  return () => {
    subscribers.delete(notify);
    if (subscribers.size === 0) {
      subscription?.remove();
      subscription = undefined;
    }
  };
}

/** Reads from the database, and reads again after any change. Wrap `read` in useCallback. */
export function useDatabaseQuery<T>(read: () => T): T {
  const currentVersion = useSyncExternalStore(subscribe, () => version);
  // The version isn't used by `read`, but a new one means the data has changed.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => read(), [read, currentVersion]);
}
