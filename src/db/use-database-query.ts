import { addDatabaseChangeListener } from 'expo-sqlite';
import { useMemo, useSyncExternalStore } from 'react';

let version = 0;
let pending: ReturnType<typeof setTimeout> | undefined;
const subscribers = new Set<() => void>();
const tableSubscribers = new Set<{ names: readonly string[]; notify: () => void }>();
let changedTables = new Set<string>();
/** Written many times while a slider moves. Mini apps read it only when they start. */
const QUIET_TABLES = ['mini_app_entries'];

// One event arrives per changed row, some before the transaction commits.
// Waiting for the current work to finish gives one update with the final data.
function handleChange({ tableName }: { tableName: string }) {
  if (QUIET_TABLES.includes(tableName)) return;
  changedTables.add(tableName);
  pending ??= setTimeout(() => {
    pending = undefined;
    version += 1;
    const tables = changedTables;
    changedTables = new Set();
    subscribers.forEach((notify) => notify());
    tableSubscribers.forEach(
      ({ names, notify }) => names.some((name) => tables.has(name)) && notify(),
    );
  }, 0);
}

let subscription: ReturnType<typeof addDatabaseChangeListener> | undefined;

function listenTo<T>(set: Set<T>, subscriber: T) {
  subscription ??= addDatabaseChangeListener(handleChange);
  set.add(subscriber);
  return () => {
    set.delete(subscriber);
    if (subscribers.size === 0 && tableSubscribers.size === 0) {
      subscription?.remove();
      subscription = undefined;
    }
  };
}

const subscribe = (notify: () => void) => listenTo(subscribers, notify);

/** Calls `notify` once after each group of changes to these tables. Returns a way to stop. */
export const onTableChange = (names: readonly string[], notify: () => void) =>
  listenTo(tableSubscribers, { names, notify });

/** Reads from the database, and reads again after any change, except to `QUIET_TABLES`. Wrap `read` in useCallback. */
export function useDatabaseQuery<T>(read: () => T): T {
  const currentVersion = useSyncExternalStore(subscribe, () => version);
  // The version isn't used by `read`, but a new one means the data has changed.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => read(), [read, currentVersion]);
}
