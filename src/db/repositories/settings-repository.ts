import { eq } from 'drizzle-orm';

import { appSettings } from '../schema';
import type { Database } from '../types';

export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

type SettingKey = 'theme' | 'complete_when_all_checked';

function isThemePreference(value: string | undefined): value is ThemePreference {
  return THEME_PREFERENCES.some((preference) => preference === value);
}

export function createSettingsRepository(db: Database) {
  function read(key: SettingKey): string | undefined {
    return db.select().from(appSettings).where(eq(appSettings.key, key)).get()?.value;
  }

  function write(key: SettingKey, value: string): void {
    const updatedAt = new Date();
    db.insert(appSettings)
      .values({ key, value, updatedAt })
      .onConflictDoUpdate({ target: appSettings.key, set: { value, updatedAt } })
      .run();
  }

  return {
    getThemePreference(): ThemePreference {
      const value = read('theme');
      return isThemePreference(value) ? value : 'system';
    },

    setThemePreference(value: ThemePreference): void {
      write('theme', value);
    },

    /** Whether ticking the last checkbox also completes the activity. Off by default. */
    getCompleteWhenAllChecked(): boolean {
      return read('complete_when_all_checked') === 'true';
    },

    setCompleteWhenAllChecked(value: boolean): void {
      write('complete_when_all_checked', String(value));
    },
  };
}
