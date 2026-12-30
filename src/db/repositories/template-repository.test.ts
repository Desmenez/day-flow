import { createTestDatabase } from '@/test/test-database';

import { migrateDatabase } from '../migrate';
import { tags } from '../schema';
import type { Database } from '../types';
import {
  createTemplateRepository,
  type TemplateInput,
  type TemplateRepository,
} from './template-repository';

let db: Database;
let templates: TemplateRepository;

beforeEach(async () => {
  db = createTestDatabase();
  await migrateDatabase(db);
  let id = 0;
  let time = 0;
  templates = createTemplateRepository(db, {
    createId: () => `id-${++id}`,
    now: () => new Date(++time),
  });
});

const input = (overrides: Partial<TemplateInput> = {}): TemplateInput => ({
  title: 'Grilled chicken',
  description: '',
  categoryId: 'cooking',
  durationMinutes: 30,
  tags: [],
  markdown: '',
  ...overrides,
});

function add(overrides: Partial<TemplateInput> = {}): string {
  const [id] = templates.create([input(overrides)]);
  if (!id) throw new Error('Nothing was created');
  return id;
}

const titles = (filter: Parameters<TemplateRepository['list']>[0]) =>
  templates.list(filter).map((template) => template.title);

it('has the default categories, each with its own icon and colour, and Other as the last', () => {
  const all = templates.listCategories();
  expect(all.map(({ id }) => id)).toEqual([
    ...['cooking', 'meals', 'exercise', 'work', 'study', 'reading', 'health', 'personal'],
    ...['family-friends', 'fun', 'household', 'other'],
  ]);
  expect(new Set(all.map(({ icon }) => icon)).size).toBe(all.length);
  all.forEach(({ id, color }) => expect(color).toBe(`category-${id}`));
});

it('returns Markdown exactly as it was saved', () => {
  const markdown = '---\r\ntitle: ไก่ย่าง\r\n---\r\n\r\n- [ ] a  \n\t- [x] b\n\n\n';
  expect(templates.get(add({ markdown }))?.markdown).toBe(markdown);
});

it('saves nothing if one of several templates is invalid', () => {
  expect(() => templates.create([input(), input({ categoryId: 'missing' })])).toThrow();
  expect(templates.count()).toBe(0);
});

describe('list', () => {
  it('puts the most recently changed first', () => {
    const first = add({ title: 'First' });
    add({ title: 'Second' });
    templates.update(first, input({ title: 'First, edited' }));
    expect(titles({})).toEqual(['First, edited', 'Second']);
  });

  it('searches the words of a plan, but not the code of its mini app', () => {
    const tool = '```html mini app: Servings\n<button>Start</button>\n```';
    add({ title: 'Curry', markdown: `Fry the paste\n\n${tool}\n\n- [ ] Add milk` });
    add({ title: 'Cut off', markdown: '```html mini app: Timer\nstop' });
    const titles = (search: string) => templates.list({ search }).map(({ title }) => title);
    expect(titles('button')).toEqual([]);
    expect(titles('paste')).toEqual(['Curry']);
    expect(titles('servings')).toEqual(['Curry']);
    expect(titles('add milk')).toEqual(['Curry']);
    expect(titles('stop')).toEqual(['Cut off']);
  });

  it('searches titles, content and tags, in English and Thai', () => {
    add({ title: 'Omelette', markdown: 'ใส่กระเทียมสามกลีบ' });
    add({ title: 'Workout', categoryId: 'exercise', tags: ['Strength'] });

    expect(titles({ search: 'omel' })).toEqual(['Omelette']);
    expect(titles({ search: 'กระเทียม' })).toEqual(['Omelette']);
    expect(titles({ search: 'strength' })).toEqual(['Workout']);
    expect(titles({ search: 'nothing' })).toEqual([]);
  });

  it('treats % and _ as ordinary characters', () => {
    add({ title: '100% rye' });
    add({ title: 'Rye' });
    expect(titles({ search: '%' })).toEqual(['100% rye']);
    expect(titles({ search: '_' })).toEqual([]);
  });

  it('combines filters', () => {
    const favorite = add({ title: 'Curry' });
    add({ title: 'Curry again' });
    add({ title: 'Read about curry', categoryId: 'reading' });
    templates.setFavorite(favorite, true);

    expect(titles({ search: 'curry', categoryId: 'cooking' })).toHaveLength(2);
    expect(titles({ search: 'curry', favoritesOnly: true })).toEqual(['Curry']);
  });
});

describe('update', () => {
  it('raises the revision only when content changes', () => {
    const id = add();
    const revision = () => templates.get(id)?.revision;

    templates.update(id, input());
    templates.setFavorite(id, true);
    expect(revision()).toBe(1);

    templates.update(id, input({ markdown: 'new' }));
    expect(revision()).toBe(2);
  });

  it('fails if the template has been deleted', () => {
    const id = add();
    templates.delete(id);
    expect(() => templates.update(id, input())).toThrow('no longer exists');
  });
});

describe('tags', () => {
  it('keeps their order and treats different capitals as one tag', () => {
    const id = add({ tags: ['Quick', 'healthy', 'quick'] });
    add({ tags: ['Healthy'] });
    expect(templates.get(id)?.tags).toEqual(['quick', 'healthy']);
    expect(db.select().from(tags).all()).toHaveLength(2);
  });

  it('removes tags that are no longer used', () => {
    const id = add({ tags: ['one', 'two'] });
    templates.update(id, input({ tags: ['two'] }));
    expect(db.select().from(tags).all()).toHaveLength(1);
    templates.delete(id);
    expect(db.select().from(tags).all()).toHaveLength(0);
  });
});

it('duplicates everything except favourite status and revision', () => {
  const id = add({ tags: ['a'], markdown: '- [ ] x' });
  templates.update(id, input({ tags: ['a'], markdown: '- [ ] y' }));
  templates.setFavorite(id, true);

  const copy = templates.get(templates.duplicate(id, 'Copy'));
  expect(copy).toMatchObject({
    title: 'Copy',
    markdown: '- [ ] y',
    tags: ['a'],
    isFavorite: false,
    revision: 1,
  });
  expect(templates.get(id)?.title).toBe('Grilled chicken');
});

it('saves more categories, finds them, copies them and counts them as a change', () => {
  const [id = ''] = templates.create([input({ moreCategories: 'fun' })]);
  expect(templates.list({ categoryId: 'fun' }).map((template) => template.id)).toEqual([id]);
  expect(templates.get(templates.duplicate(id, 'Copy'))?.moreCategories).toBe('fun');
  templates.update(id, input({ moreCategories: 'fun' }));
  expect(templates.get(id)?.revision).toBe(1);
  templates.update(id, input());
  expect(templates.get(id)).toMatchObject({ revision: 2, moreCategories: '' });
});
