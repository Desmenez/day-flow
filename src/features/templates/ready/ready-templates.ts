import type { Template, TemplateInput } from '@/db/repositories/template-repository';
import { miniAppId } from '@/features/mini-apps/entries';
import type { Language } from '@/i18n/translate';

import { EMPTY_DRAFT, validateDraft } from '../template-draft';

import { ENGLISH } from './en';
import { THAI } from './th';

/** How one is written in `en.ts` and `th.ts`. */
export type ReadyText = {
  /** The same in both languages. */
  key: string;
  title: string;
  description: string;
  /** The ID of a category that the app comes with. */
  category: string;
  minutes: number;
  tags: string[];
  text: string;
  /** Recognises the plain example of an earlier version that this one replaces. */
  old?: string;
};

export type ReadyTemplate = {
  id: string;
  input: TemplateInput;
  old?: string;
  /** The name of its first mini app. */
  tool?: string;
};

/**
 * Must never change, or the app would offer a template again that the user already has. A new
 * template goes at the end.
 */
const KEYS = [
  'garlic-chicken',
  'basil-chicken',
  'overnight-oats',
  'week-of-meals',
  'full-body',
  'first-run',
  'stretching',
  'water',
  'breathing',
  'sleep',
  'vocabulary',
  'exam',
  'read-book',
  'deep-work',
  'meeting',
  'morning',
  'chiang-mai',
  'tokyo',
  'month-budget',
  'cleaning',
  'shopping',
  'party',
];

function idOf(key: string, language: Language): string {
  const number = KEYS.indexOf(key) + 1;
  if (number === 0) throw new Error(`The template "${key}" has no number`);
  const end = (language === 'th' ? 2000 : 1000) + number;
  return `da7f1000-0000-4000-8000-${String(end).padStart(12, '0')}`;
}

function build(texts: ReadyText[], language: Language): ReadyTemplate[] {
  return texts.map(({ key, title, description, category, minutes, tags, text, old }) => {
    const result = validateDraft({
      ...EMPTY_DRAFT,
      title,
      description,
      categoryId: category,
      duration: String(minutes),
      tags: tags.join(', '),
      markdown: text,
    });
    if (!result.ok) throw new Error(`The template "${key}" is invalid`);
    const tool = /^`{3,}html mini app: (.+)$/m.exec(text)?.[1];
    return { id: idOf(key, language), input: result.input, old, tool };
  });
}

const built: Partial<Record<Language, ReadyTemplate[]>> = {};

/** The templates that the app comes with. None is in the Library until the user adds it. */
export const getReadyTemplates = (language: Language): ReadyTemplate[] =>
  (built[language] ??= build(language === 'th' ? THAI() : ENGLISH(), language));

export type ReadyState =
  /** `id` is the one in the Library. */
  | { is: 'added'; id: string }
  /** The user still has the plain example, unchanged, under this ID. */
  | { is: 'old'; id: string }
  | { is: 'new' };

/** What the Library has of each ready-made template. */
export function compareReady(
  ready: readonly ReadyTemplate[],
  library: readonly Pick<Template, 'id' | 'title' | 'markdown'>[],
): Map<string, ReadyState> {
  const ids = new Set(library.map(({ id }) => id));
  const byText = new Map(library.map(({ markdown, ...rest }) => [miniAppId(markdown), rest]));
  return new Map(
    ready.map(({ id, input, old }): [string, ReadyState] => {
      if (ids.has(id)) return [id, { is: 'added', id }];
      const same = byText.get(miniAppId(input.markdown));
      if (same) return [id, { is: 'added', id: same.id }];
      const older = old === undefined ? undefined : byText.get(old);
      // With another title, the user made it their own.
      const isOld = older !== undefined && older.title === input.title;
      return [id, isOld ? { is: 'old', id: older.id } : { is: 'new' }];
    }),
  );
}
