import type { List, RootContent } from 'mdast';
import { toString } from 'mdast-util-to-string';

import { migrateDatabase } from '@/db/migrate';
import { createTemplateRepository } from '@/db/repositories/template-repository';
import { listMiniApps } from '@/features/markdown/mini-app';
import { readOnlineParts } from '@/features/markdown/online-part';
import { parseMarkdown } from '@/features/markdown/parse-markdown';
import {
  isTaskList,
  readFacts,
  readNutrition,
  readTaskParts,
  taskListKind,
} from '@/features/markdown/plan-parts';
import { miniAppId } from '@/features/mini-apps/entries';

import { createTestDatabase } from '@/test/test-database';

import { compareReady, getReadyTemplates } from './ready-templates';

const LANGUAGES = ['en', 'th'] as const;

async function openLibrary() {
  const db = createTestDatabase();
  await migrateDatabase(db);
  let id = 0;
  return createTemplateRepository(db, { createId: () => `id-${++id}` });
}

/** What a plan is drawn with, in order. Text itself is left out. */
function shapeOf(markdown: string): string[] {
  const nodes = parseMarkdown(markdown).children;
  return nodes.flatMap((node: RootContent, index) => {
    if (node.type === 'code') return ['mini app'];
    if (node.type === 'table') return [readNutrition(node) ? 'nutrition' : 'table'];
    if (node.type === 'paragraph') {
      if (readOnlineParts(node)) return ['online'];
      return [readFacts(node) ? 'facts' : 'text'];
    }
    if (node.type !== 'list' || !isTaskList(node)) return [node.type];
    const above = nodes[index - 1];
    const kind = taskListKind(node, above?.type === 'heading' ? toString(above) : '');
    return [`${kind} ${node.children.length}`];
  });
}

const tasksOf = (markdown: string) =>
  parseMarkdown(markdown)
    .children.filter((node): node is List => node.type === 'list' && isTaskList(node))
    .flatMap(({ children }) => children);

describe.each(LANGUAGES)('ready-made templates in %s', (language) => {
  const templates = getReadyTemplates(language);

  it('are complete, each with an ID of its own', async () => {
    expect(templates.length).toBeGreaterThanOrEqual(22);
    expect(new Set(templates.map(({ id }) => id)).size).toBe(templates.length);
    const repository = await openLibrary();
    const categories = repository.listCategories().map(({ id }) => id);
    const used = new Set(templates.map(({ input }) => input.categoryId));
    const without = categories.filter((id) => !used.has(id));
    expect(without).toEqual(['fun', 'other']);
    expect([...used].every((id) => categories.includes(id))).toBe(true);
  });

  it.each(templates.map((template) => [template.input.title, template] as const))(
    '"%s" uses the interactive parts',
    (_title, { input, tool }) => {
      expect(input.description).not.toBe('');
      expect(input.durationMinutes).toBeGreaterThan(0);
      expect(input.tags.length).toBeGreaterThan(0);
      const miniApps = listMiniApps(input.markdown);
      expect(miniApps).toHaveLength(1);
      expect(miniApps[0]?.title).toBe(tool);
      expect(miniApps[0]?.code).not.toMatch(/https?:|100vh/);

      const tasks = tasksOf(input.markdown);
      expect(tasks.length).toBeGreaterThan(1);
      for (const { children } of tasks) {
        const [line] = children;
        if (line?.type !== 'paragraph') throw new Error('An empty task');
        // Every line has a picture of its own.
        expect(readTaskParts(line, 'items').emoji).toBeDefined();
      }
      // Globes that aren't understood would stay as text.
      const globes = input.markdown.split('\n').filter((text) => text.startsWith('🌐')).length;
      expect(shapeOf(input.markdown).filter((part) => part === 'online')).toHaveLength(globes);
    },
  );
});

it('says the same in both languages', () => {
  const [english, thai] = LANGUAGES.map(getReadyTemplates);
  expect(thai?.length).toBe(english?.length);
  english?.forEach(({ id, input, old }, index) => {
    const other = thai?.[index];
    expect(other?.id.slice(-3)).toBe(id.slice(-3));
    expect(other?.input).toMatchObject({
      categoryId: input.categoryId,
      durationMinutes: input.durationMinutes,
    });
    expect(shapeOf(other?.input.markdown ?? '')).toEqual(shapeOf(input.markdown));
    expect(Boolean(other?.old)).toBe(Boolean(old));
  });
});

it('sees energy that fits protein, carbs and fat', () => {
  const rows = getReadyTemplates('en').flatMap(({ input }) =>
    parseMarkdown(input.markdown).children.flatMap((node) =>
      node.type === 'table' ? (readNutrition(node) ?? []) : [],
    ),
  );
  expect(rows).toHaveLength(3);
  for (const { energy, macros } of rows) {
    const [protein = 0, carbs = 0, fat = 0] = macros.map(({ amount }) => parseFloat(amount));
    const sum = protein * 4 + carbs * 4 + fat * 9;
    expect(Math.abs(sum - Number(energy.amount)) / sum).toBeLessThan(0.06);
  }
});

describe('what the Library has', () => {
  const ready = getReadyTemplates('en');
  const [first, second] = ready;
  if (!first || !second) throw new Error('No templates');

  it('adds each one once, also after the user changed it', async () => {
    const repository = await openLibrary();
    repository.import({ add: [first], update: [] });
    repository.update(first.id, { ...first.input, title: 'Mine', markdown: 'Mine' });
    const states = compareReady(ready, repository.listWithText());
    expect(states.get(first.id)).toEqual({ is: 'added', id: first.id });
    expect(states.get(second.id)).toEqual({ is: 'new' });
  });

  it('knows a copy with the same text', () => {
    const library = [{ id: 'copy', title: 'Copy', markdown: first.input.markdown }];
    expect(compareReady(ready, library).get(first.id)).toEqual({ is: 'added', id: 'copy' });
  });

  it('offers to update a plain example only if nothing in it was changed', () => {
    const markdown = 'the old text';
    const old = [{ ...first, old: miniAppId(markdown) }];
    const { title } = first.input;
    const stateWith = (template: { title: string; markdown: string }) =>
      compareReady(old, [{ id: 'mine', ...template }]).get(first.id);
    expect(stateWith({ title, markdown })).toEqual({ is: 'old', id: 'mine' });
    expect(stateWith({ title: 'My chicken', markdown })).toEqual({ is: 'new' });
    expect(stateWith({ title, markdown: `${markdown}!` })).toEqual({ is: 'new' });
  });
});
