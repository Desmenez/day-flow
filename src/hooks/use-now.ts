import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

const REFRESH_MS = 60_000;

/** The current time, refreshed every minute and whenever the app returns to the foreground. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = setInterval(refresh, REFRESH_MS);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);

  return now;
}
