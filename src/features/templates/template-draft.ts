import { toString } from 'mdast-util-to-string';

import type { Template, TemplateInput } from '@/db/repositories/template-repository';
import { MAX_DURATION_MINUTES, readFrontMatter } from '@/features/markdown/front-matter';
import { parseMarkdown } from '@/features/markdown/parse-markdown';
import { findFencedDocument, unwrapCodeFence } from '@/features/markdown/unwrap-code-fence';

import { DEFAULT_CATEGORY_ID, readCategories } from './category-choice';

/** The editor's fields, as the user typed them. */
export type TemplateDraft = {
  title: string;
  description: string;
  categoryId: string;
  moreCategories: string;
  duration: string;
  tags: string;
  markdown: string;
};

export const EMPTY_DRAFT: TemplateDraft = {
  title: '',
  description: '',
  categoryId: DEFAULT_CATEGORY_ID,
  moreCategories: '',
  duration: '',
  tags: '',
  markdown: '',
};

export function toDraft(template: TemplateInput | Template): TemplateDraft {
  const { title, description, categoryId, moreCategories = '' } = template;
  const { durationMinutes, tags, markdown } = template;
  const duration = durationMinutes === null ? '' : String(durationMinutes);
  const categories = { categoryId, moreCategories };
  return { title, description, ...categories, duration, tags: tags.join(', '), markdown };
}

export function isSameDraft(a: TemplateDraft, b: TemplateDraft): boolean {
  return (Object.keys(a) as (keyof TemplateDraft)[]).every((key) => a[key] === b[key]);
}

export type DraftErrors = { title?: true; duration?: true };

export function validateDraft(
  draft: TemplateDraft,
): { ok: true; input: TemplateInput } | { ok: false; errors: DraftErrors } {
  const title = draft.title.trim();
  const duration = draft.duration.trim();
  const durationMinutes = duration === '' ? null : Number(duration);
  const durationIsValid =
    durationMinutes === null ||
    (Number.isInteger(durationMinutes) &&
      durationMinutes >= 1 &&
      durationMinutes <= MAX_DURATION_MINUTES);

  if (!title || !durationIsValid) {
    return {
      ok: false,
      errors: { ...(!title && { title: true }), ...(!durationIsValid && { duration: true }) },
    };
  }
  return {
    ok: true,
    input: {
      title,
      description: draft.description.trim(),
      categoryId: draft.categoryId,
      moreCategories: draft.moreCategories,
      durationMinutes,
      tags: parseTags(draft.tags),
      markdown: draft.markdown,
    },
  };
}

function parseTags(text: string): string[] {
  return text
    .split(/[,\n]/)
    .map((tag) => tag.trim().replace(/^#/, ''))
    .filter(Boolean);
}

export type PasteResult = { draft: TemplateDraft; frontMatterIsInvalid: boolean };

/**
 * Uses pasted Markdown as the content, and fills in fields the user has left
 * empty from its front matter. Without a title there, uses the first heading.
 */
export function applyPaste(
  draft: TemplateDraft,
  pasted: string,
  findCategoryId: (name: string) => string | undefined,
): PasteResult {
  const markdown = findFencedDocument(pasted) ?? unwrapCodeFence(pasted);
  const root = parseMarkdown(markdown);
  const frontMatter = readFrontMatter(root);
  const values = frontMatter.status === 'ok' ? frontMatter.values : {};

  const heading = root.children.find((node) => node.type === 'heading');
  const { categoryId, moreCategories } =
    draft.categoryId === DEFAULT_CATEGORY_ID && values.category
      ? readCategories(values.category, findCategoryId).choice
      : draft;

  return {
    draft: {
      title: draft.title || values.title || (heading ? toString(heading) : ''),
      description: draft.description || (values.description ?? ''),
      categoryId,
      moreCategories,
      duration: draft.duration || (values.durationMinutes?.toString() ?? ''),
      tags: draft.tags || (values.tags?.join(', ') ?? ''),
      markdown,
    },
    frontMatterIsInvalid: frontMatter.status === 'invalid',
  };
}
