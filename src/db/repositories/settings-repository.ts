import { eq } from 'drizzle-orm';

import { appSettings } from '../schema';
import type { Database } from '../types';

export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

const THEME_KEY = 'theme';

function isThemePreference(value: string | undefined): value is ThemePreference {
  return THEME_PREFERENCES.some((preference) => preference === value);
}

export function createSettingsRepository(db: Database) {
  return {
    getThemePreference(): ThemePreference {
      const row = db.select().from(appSettings).where(eq(appSettings.key, THEME_KEY)).get();
      return isThemePreference(row?.value) ? row.value : 'system';
    },

    setThemePreference(value: ThemePreference): void {
      const updatedAt = new Date();
      db.insert(appSettings)
        .values({ key: THEME_KEY, value, updatedAt })
        .onConflictDoUpdate({ target: appSettings.key, set: { value, updatedAt } })
        .run();
    },
  };
}
