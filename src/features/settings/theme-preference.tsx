import { colorScheme } from 'nativewind';
import { createContext, use, useCallback, useState, type ReactNode } from 'react';

import { db } from '@/db/client';
import {
  createSettingsRepository,
  type ThemePreference,
} from '@/db/repositories/settings-repository';

const settings = createSettingsRepository(db);

type ThemePreferenceContextValue = {
  preference: ThemePreference;
  /** Saves first, then applies. Throws if the choice could not be saved. */
  changePreference: (next: ThemePreference) => void;
};

const ThemePreferenceContext = createContext<ThemePreferenceContextValue | null>(null);

/** Must be inside DatabaseProvider: it reads the saved theme before the first screen is drawn. */
export function ThemePreferenceProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState(() => {
    const saved = settings.getThemePreference();
    colorScheme.set(saved);
    return saved;
  });

  const changePreference = useCallback((next: ThemePreference) => {
    settings.setThemePreference(next);
    colorScheme.set(next);
    setPreference(next);
  }, []);

  return (
    <ThemePreferenceContext value={{ preference, changePreference }}>
      {children}
    </ThemePreferenceContext>
  );
}

export function useThemePreference(): ThemePreferenceContextValue {
  const value = use(ThemePreferenceContext);
  if (!value) throw new Error('useThemePreference needs a ThemePreferenceProvider above it');
  return value;
}
