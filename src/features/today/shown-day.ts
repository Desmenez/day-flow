import { useSyncExternalStore } from 'react';

type ShownDay = {
  /** Empty means today, so the open page moves on at midnight. */
  date?: string;
  /** Changes with every request, also for the day that is already shown. */
  visit: number;
};

/** The day on the Today tab until the app closes. Here, so that other screens can change it. */
let shown: ShownDay = { visit: 0 };
const subscribers = new Set<() => void>();

function subscribe(notify: () => void) {
  subscribers.add(notify);
  return () => void subscribers.delete(notify);
}

/** Shows a day from its start. Without a date, that is today. */
export function showDay(date?: string): void {
  shown = { date, visit: shown.visit + 1 };
  subscribers.forEach((notify) => notify());
}

export const useShownDay = (): ShownDay => useSyncExternalStore(subscribe, () => shown);
