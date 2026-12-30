import { randomUUID } from 'node:crypto';

import {
  createTemplateRepository,
  type TemplateRepository,
} from '@/db/repositories/template-repository';
import { migrateDatabase } from '@/db/migrate';
import { getReadyTemplates } from '@/features/templates/ready/ready-templates';
import { createTestDatabase } from '@/test/test-database';

import { compareTemplates, defaultChoice, toImport, type Choice } from './compare-templates';
import { writeTemplate } from './file-format';
import { uniqueFileNames } from './file-names';
import { readSources } from './read-sources';
import { writeZip } from './zip';

const IDS = ['cooking', 'meals', 'exercise', 'study', 'reading', 'personal', 'household', 'other'];

async function createLibrary(): Promise<TemplateRepository> {
  const db = createTestDatabase();
  await migrateDatabase(db);
  return createTemplateRepository(db, { createId: randomUUID });
}

function exportZip(library: TemplateRepository): Uint8Array {
  const templates = library.listWithText();
  const names = uniqueFileNames(templates.map(({ title }) => title));
  return writeZip(
    templates.map((template, i) => ({ name: names[i] ?? '', text: writeTemplate(template) })),
  );
}

function compare(library: TemplateRepository, bytes: Uint8Array) {
  const source = { name: 'a.zip', size: bytes.length, read: () => bytes };
  const { templates, problems } = readSources([source], (name) => IDS.find((id) => id === name));
  expect(problems).toEqual([]);
  return compareTemplates(templates, library.listWithText());
}

function importZip(library: TemplateRepository, bytes: Uint8Array, choice?: Choice) {
  const rows = compare(library, bytes);
  library.import(
    toImport(
      rows,
      rows.map((row) => (row.state === 'changed' && choice) || defaultChoice(row)),
    ),
  );
  return rows.map(({ state }) => state);
}

const contentOf = (library: TemplateRepository) =>
  library
    .listWithText()
    .map(({ id, title, description, categoryId, durationMinutes, tags }) => ({
      ...{ id, title, description, categoryId, durationMinutes, tags },
    }))
    .sort((a, b) => a.id.localeCompare(b.id));

const PLAIN = {
  title: 'ชา',
  description: 'ร้อน',
  categoryId: 'meals',
  durationMinutes: 5,
  tags: ['a'],
  markdown: '- [ ] ต้มน้ำ',
};

describe('a Library as a ZIP', () => {
  let first: TemplateRepository;
  let second: TemplateRepository;
  beforeEach(async () => {
    [first, second] = [await createLibrary(), await createLibrary()];
    first.create([
      ...getReadyTemplates('th')
        .slice(0, 4)
        .map(({ input }) => input),
      PLAIN,
    ]);
  });

  it('comes back in another Dayflow, and only once', () => {
    const zip = exportZip(first);
    expect(new Set(importZip(second, zip))).toEqual(new Set(['new']));
    expect(contentOf(second)).toEqual(contentOf(first));
    expect(new Set(importZip(second, zip))).toEqual(new Set(['same']));
    expect(new Set(importZip(first, zip))).toEqual(new Set(['same']));
    // And back again from the second one.
    expect(new Set(importZip(first, exportZip(second)))).toEqual(new Set(['same']));
    expect(second.count()).toBe(5);
  });

  it('holds 100 templates', () => {
    first.create(Array.from({ length: 95 }, (_, i) => ({ ...PLAIN, markdown: `${i}` })));
    importZip(second, exportZip(first));
    expect(contentOf(second)).toHaveLength(100);
    expect(contentOf(second)).toEqual(contentOf(first));
  });

  it('keeps both when one changed, and the new one is then recognised', () => {
    const [id = ''] = second.create([PLAIN]);
    const zip = exportZip(second);
    second.update(id, { ...PLAIN, markdown: 'mine' });
    expect(importZip(second, zip)).toEqual(['changed']);
    expect(second.count()).toBe(2);
    expect(second.get(id)).toMatchObject({ markdown: 'mine', revision: 2 });
    expect(importZip(second, zip)).toEqual(['same']);
  });

  it('updates the user’s own only when asked, as an edit', () => {
    const [id = ''] = second.create([PLAIN]);
    second.setFavorite(id, true);
    const zip = exportZip(second);
    second.update(id, { ...PLAIN, markdown: 'mine' });
    importZip(second, zip, 'update');
    expect(second.count()).toBe(1);
    expect(second.get(id)).toMatchObject({ ...PLAIN, revision: 3, isFavorite: true });
  });

  it('leaves it alone when skipped', () => {
    const [id = ''] = second.create([PLAIN]);
    const zip = exportZip(second);
    second.update(id, { ...PLAIN, markdown: 'mine' });
    importZip(second, zip, 'skip');
    expect(second.count()).toBe(1);
    expect(second.get(id)?.markdown).toBe('mine');
  });

  it('knows templates with repeated or reordered tags', () => {
    const text = '---\ntitle: Tea\ntags: [Zest, dinner, Dinner, apple]\n---\nHi';
    const zip = writeZip([{ name: 'a.md', text }]);
    expect(importZip(second, zip)).toEqual(['new']);
    expect(importZip(second, zip)).toEqual(['same']);
  });

  it('gives a new ID if the one in the file was taken meanwhile', () => {
    const [id = ''] = second.create([PLAIN]);
    const [added] = second.import({ add: [{ id, input: PLAIN }], update: [] });
    expect(added).not.toBe(id);
    expect(second.count()).toBe(2);
  });

  it('saves nothing if one of them fails', () => {
    const update = [{ id: 'gone', input: PLAIN }];
    expect(() => second.import({ add: [{ input: PLAIN }], update })).toThrow('no longer exists');
    expect(second.count()).toBe(0);
  });
});

describe('compareTemplates', () => {
  const id = '6f0c1d2e-0000-4000-8000-00000000abcd';
  const imported = (changes = {}) => ({
    kind: 'template' as const,
    input: { ...PLAIN, ...changes },
    notes: [],
  });

  it('knows the same content without an ID, and notes the same title', () => {
    const rows = compareTemplates(
      [imported(), imported({ markdown: 'other' }), imported({ title: 'x' })],
      [{ id, moreCategories: '', ...PLAIN }],
    );
    expect(rows.map(({ state, hasSameTitle }) => [state, hasSameTitle])).toEqual([
      ['same', true],
      ['new', true],
      ['new', false],
    ]);
  });

  it('gives an ID to only one of two files', () => {
    const rows = compareTemplates(
      [
        { ...imported(), id },
        { ...imported({ title: 'x' }), id },
      ],
      [],
    );
    expect(rows.map((row) => row.id)).toEqual([id, undefined]);
  });
});
