import Storage from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';

/** A choice that belongs to this phone, so it isn't in the database or in backups. On at first. */
export function createKeptSwitch(key: string) {
  const subscribers = new Set<() => void>();
  let isOn: boolean | undefined;
  const get = (): boolean => (isOn ??= Storage.getItemSync(key) !== 'off');
  const subscribe = (notify: () => void) => {
    subscribers.add(notify);
    return () => void subscribers.delete(notify);
  };
  return {
    useIsOn: (): boolean => useSyncExternalStore(subscribe, get),
    set: (next: boolean): void => {
      isOn = next;
      subscribers.forEach((notify) => notify());
      try {
        Storage.setItemSync(key, next ? 'on' : 'off');
      } catch (error) {
        console.warn('The choice could not be kept', error);
      }
    },
  };
}
