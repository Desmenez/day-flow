import { addNetworkStateListener, getNetworkStateAsync, type NetworkState } from 'expo-network';
import { useCallback, useEffect, useSyncExternalStore } from 'react';

import { createOnlineCache, type Loaded } from './online-cache';

const cache = createOnlineCache();

const isOffline = ({ isConnected, isInternetReachable }: NetworkState) =>
  isConnected === false || isInternetReachable === false;

/**
 * The answer of a website, or why there is none. Asks when the part appears, and again once the
 * internet is back. `load` has to stay the same between renders.
 */
export function useOnline<T>(key: string, load: () => Promise<T>, maxAge: number) {
  const loaded = useSyncExternalStore(
    cache.subscribe,
    useCallback((): Loaded<T> => cache.get<T>(key), [key]),
  );
  const retry = useCallback(() => void cache.load(key, load, maxAge), [key, load, maxAge]);
  useEffect(() => {
    retry();
    const listener = addNetworkStateListener((state) => {
      if (cache.get(key)?.problem === 'offline' && !isOffline(state)) retry();
    });
    return () => listener.remove();
  }, [key, retry]);

  /** For a picture that didn't load, which doesn't say why. */
  const failPicture = useCallback(async () => {
    const state = await getNetworkStateAsync().catch(() => undefined);
    cache.fail(key, state && isOffline(state) ? 'offline' : 'busy');
  }, [key]);
  return { loaded, retry, failPicture };
}
