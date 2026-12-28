import { useLocales } from 'expo-localization';

import type { TranslationKey } from './en';
import { resolveLanguage, translate } from './translate';

/** Follows the device language, including changes made while the app is open. */
export function useI18n() {
  const language = resolveLanguage(useLocales().map((locale) => locale.languageCode));
  return { language, t: (key: TranslationKey) => translate(language, key) };
}
