import { createContext, use, useMemo } from 'react';

import { translate, type Language } from '@/i18n/translate';
import { useI18n, type Translate } from '@/i18n/use-i18n';

/** The language of the text, or nothing if it has no letters to tell. */
export function languageOfText(text: string): Language | undefined {
  if (/[ก-๙]/.test(text)) return 'th';
  return /[a-z]/i.test(text) ? 'en' : undefined;
}

/** Set by MarkdownView. */
export const ContentLanguageContext = createContext<Language | undefined>(undefined);

/**
 * For words that stand within a plan, such as "Step 1". They follow the plan's language, because
 * a Thai plan on an English phone would otherwise mix both in one line.
 */
export function useContentText(): Translate {
  const contentLanguage = use(ContentLanguageContext);
  const { language: appLanguage } = useI18n();
  const language = contentLanguage ?? appLanguage;
  return useMemo(() => (key, values) => translate(language, key, values), [language]);
}
