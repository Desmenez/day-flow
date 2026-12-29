import { OnlineError, type OnlineProblem } from './services';

export type Loaded<T> =
  { data: T; problem?: undefined } | { data?: undefined; problem: OnlineProblem } | undefined;

/** Keeps answers while Dayflow is open, so that scrolling or going back doesn't ask again. */
export function createOnlineCache(now: () => number = Date.now) {
  const loaded = new Map<string, { value: Loaded<unknown>; at: number }>();
  const running = new Set<string>();
  const subscribers = new Set<() => void>();
  const set = (key: string, value: Loaded<unknown>) => {
    if (value) loaded.set(key, { value, at: now() });
    else loaded.delete(key);
    subscribers.forEach((notify) => notify());
  };
  return {
    subscribe: (notify: () => void) => {
      subscribers.add(notify);
      return () => void subscribers.delete(notify);
    },
    /** Nothing while it loads. `T` has to be what `load` of this key gives. */
    get: <T>(key: string) => loaded.get(key)?.value as Loaded<T>,
    /** Asks, unless there is an answer that isn't older than `maxAge`. */
    async load(key: string, load: () => Promise<unknown>, maxAge: number): Promise<void> {
      const known = loaded.get(key);
      if (running.has(key)) return;
      if (known?.value && !known.value.problem && now() - known.at < maxAge) return;
      running.add(key);
      // An older answer stays until there is a newer one.
      if (known?.value?.problem) set(key, undefined);
      try {
        set(key, { data: await load() });
      } catch (error) {
        const problem = error instanceof OnlineError ? error.problem : 'busy';
        if (!(error instanceof OnlineError)) console.warn('An online part failed', error);
        set(key, { problem });
      } finally {
        running.delete(key);
      }
    },
    /** For an answer whose pictures couldn't be loaded. */
    fail: (key: string, problem: OnlineProblem) => set(key, { problem }),
  };
}
