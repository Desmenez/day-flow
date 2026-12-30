import { or, sql, type SQL } from 'drizzle-orm';

import type { activities, activityTemplates } from './schema';

/** Finds what has this category, whether it is the main one or one of the others. */
export const inCategory = (
  { categoryId, moreCategories }: typeof activities | typeof activityTemplates,
  id: string,
): SQL | undefined =>
  or(
    sql`${categoryId} = ${id}`,
    // Commas on both sides, so that a part of another ID doesn't count.
    sql`instr(',' || ${moreCategories} || ',', ${`,${id},`}) > 0`,
  );
