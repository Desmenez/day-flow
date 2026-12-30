import { useCallback, useMemo } from 'react';

import type { Category } from '@/db/repositories/template-repository';
import { useDatabaseQuery } from '@/db/use-database-query';
import { en, type TranslationKey } from '@/i18n/en';
import { th } from '@/i18n/th';
import { useI18n } from '@/i18n/use-i18n';

import { categoriesOf, type CategoryChoice } from './category-choice';
import { templateRepository } from './template-store';

export type LabelledCategory = Category & { label: string };

function isTranslationKey(key: string): key is TranslationKey {
  return key in en;
}

export function useCategories() {
  const { t } = useI18n();
  const rows = useDatabaseQuery(templateRepository.listCategories);

  return useMemo(() => {
    const categories = rows.map((row): LabelledCategory => {
      const key = `category.${row.id}`;
      return { ...row, label: row.name ?? (isTranslationKey(key) ? t(key) : row.id) };
    });
    const byId = new Map(categories.map((category) => [category.id, category]));
    return { categories, byId };
  }, [rows, t]);
}

/** The main category, and a short text for all of them, such as "Cooking +1". */
export function useDescribeCategories() {
  const { byId } = useCategories();
  return useCallback(
    (choice: CategoryChoice) => {
      const main = byId.get(choice.categoryId);
      const others = categoriesOf(choice).length - 1;
      return { main, text: [main?.label, others > 0 && `+${others}`].filter(Boolean).join(' ') };
    },
    [byId],
  );
}

/** Finds a category by its ID or its name in either language, ignoring capitals. */
export function findCategoryId(categories: Category[], name: string): string | undefined {
  const wanted = name.trim().toLowerCase();
  return categories.find(({ id, name: customName }) => {
    const key = `category.${id}`;
    const names = [id, customName, ...(isTranslationKey(key) ? [en[key], th[key]] : [])];
    return names.some((candidate) => candidate?.toLowerCase() === wanted);
  })?.id;
}
