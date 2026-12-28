import { en, type TranslationKey } from './en';
import { th } from './th';

export type Language = 'en' | 'th';

const dictionaries: Record<Language, Record<TranslationKey, string>> = { en, th };

/** Picks the first supported language in the user's order of preference. */
export function resolveLanguage(preferred: readonly (string | null)[]): Language {
  return preferred.find((code): code is Language => code === 'en' || code === 'th') ?? 'en';
}

export function translate(language: Language, key: TranslationKey): string {
  return dictionaries[language][key];
}
