import { useLocales } from 'expo-localization';
import { useMemo } from 'react';

import type { TranslationKey } from './en';
import { resolveLanguage, translate } from './translate';

export type Translate = (key: TranslationKey, values?: Record<string, string | number>) => string;

/** Follows the device language, including changes made while the app is open. */
export function useI18n() {
  const language = resolveLanguage(useLocales().map((locale) => locale.languageCode));
  return useMemo(() => {
    const t: Translate = (key, values) => translate(language, key, values);
    return { language, t };
  }, [language]);
}
