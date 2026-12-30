import {
  categoriesOf,
  isSameChoice,
  readCategories,
  toCategoryChoice,
  toggleCategory,
  writeCategories,
} from './category-choice';

const one = { categoryId: 'cooking', moreCategories: '' };
const two = { categoryId: 'cooking', moreCategories: 'family-friends' };

it('adds at the end, and the next one becomes the main one', () => {
  expect(toggleCategory(one, 'family-friends')).toEqual(two);
  expect(toggleCategory(two, 'family-friends')).toEqual(one);
  expect(toggleCategory(two, 'cooking')).toEqual({
    categoryId: 'family-friends',
    moreCategories: '',
  });
});

it('never has "Other" beside another category', () => {
  const other = { categoryId: 'other', moreCategories: '' };
  expect(toggleCategory({ categoryId: 'other' }, 'cooking')).toEqual(one);
  expect(toggleCategory(two, 'other')).toEqual(other);
  expect(toggleCategory(one, 'cooking')).toEqual(other);
  expect(toggleCategory(other, 'other')).toEqual(other);
  expect(toCategoryChoice(['other', 'fun', 'fun'])).toEqual({
    categoryId: 'fun',
    moreCategories: '',
  });
});

it('compares and lists', () => {
  expect(isSameChoice({ categoryId: 'cooking' }, one)).toBe(true);
  expect(isSameChoice(one, two)).toBe(false);
  expect(categoriesOf({ categoryId: 'work', moreCategories: 'fun,study' })).toEqual([
    'work',
    'fun',
    'study',
  ]);
});

it('comes back from a file, and says which names it does not know', () => {
  const find = (name: string) => ['cooking', 'family-friends'].find((id) => id === name);
  expect(readCategories(writeCategories(two), find)).toEqual({ choice: two, unknown: [] });
  expect(readCategories('sport, cooking,', find)).toEqual({ choice: one, unknown: ['sport'] });
  expect(readCategories('', find).choice.categoryId).toBe('other');
});
