import { en, type TranslationKey } from './en';
import { th } from './th';

export type Language = 'en' | 'th';

const dictionaries: Record<Language, Record<TranslationKey, string>> = { en, th };

/** Picks the first supported language in the user's order of preference. */
export function resolveLanguage(preferred: readonly (string | null)[]): Language {
  return preferred.find((code): code is Language => code === 'en' || code === 'th') ?? 'en';
}

/** Replaces placeholders such as `{title}` with the given values. */
export function translate(
  language: Language,
  key: TranslationKey,
  values: Record<string, string | number> = {},
): string {
  return dictionaries[language][key].replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    String(values[name] ?? placeholder),
  );
}
