/**
 * The categories of an activity or a template. The first one is the main one, which gives it its
 * icon and colour. The others are saved as one text, such as "family-friends,fun". Without React
 * or the app's database.
 */
export type CategoryChoice = { categoryId: string; moreCategories?: string };

/** For what has no other category, so it never stands beside one. */
export const DEFAULT_CATEGORY_ID = 'other';

/** The IDs, with the main one first. */
export const categoriesOf = ({ categoryId, moreCategories = '' }: CategoryChoice): string[] => [
  categoryId,
  ...moreCategories.split(',').filter(Boolean),
];

export function toCategoryChoice(ids: readonly string[]): Required<CategoryChoice> {
  const [categoryId = DEFAULT_CATEGORY_ID, ...others] = [...new Set(ids)].filter(
    (id) => id !== DEFAULT_CATEGORY_ID,
  );
  return { categoryId, moreCategories: others.join(',') };
}

/** Adds a category at the end, or takes it away. Without the main one, the next takes its place. */
export function toggleCategory(choice: CategoryChoice, id: string): Required<CategoryChoice> {
  const ids = categoriesOf(choice);
  if (id === DEFAULT_CATEGORY_ID) return toCategoryChoice([]);
  return toCategoryChoice(ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]);
}

export const isSameChoice = (one: CategoryChoice, other: CategoryChoice): boolean =>
  one.categoryId === other.categoryId &&
  (one.moreCategories ?? '') === (other.moreCategories ?? '');

/** For a file or a prompt, such as "cooking, family-friends". */
export const writeCategories = (choice: CategoryChoice): string => categoriesOf(choice).join(', ');

/** Reads one or more names with commas. `unknown` has those that aren't a category. */
export function readCategories(
  text: string,
  findCategoryId: (name: string) => string | undefined,
): { choice: Required<CategoryChoice>; unknown: string[] } {
  const names = text.split(',').flatMap((name) => name.trim() || []);
  const found = names.map((name) => ({ name, id: findCategoryId(name) }));
  return {
    choice: toCategoryChoice(found.flatMap(({ id }) => id ?? [])),
    unknown: found.flatMap(({ name, id }) => (id ? [] : name)),
  };
}
