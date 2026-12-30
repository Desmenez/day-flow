import { sql } from 'drizzle-orm';

import { createTestDatabase } from '@/test/test-database';

import { migrateDatabase } from '../migrate';
import { activities, checklistItems } from '../schema';
import type { Database } from '../types';
import { createActivityRepository, isOwn, type ActivityRepository } from './activity-repository';
import {
  createTemplateRepository,
  type Template,
  type TemplateInput,
  type TemplateRepository,
} from './template-repository';

let db: Database;
let templates: TemplateRepository;
let repository: ActivityRepository;

beforeEach(async () => {
  db = createTestDatabase();
  await migrateDatabase(db);
  let id = 0;
  let time = 0;
  const dependencies = {
    createId: () => `id-${++id}`,
    readChecks: () => [],
    now: () => new Date(++time),
  };
  templates = createTemplateRepository(db, dependencies);
  repository = createActivityRepository(db, dependencies);
});

const input: TemplateInput = {
  title: 'Curry',
  description: 'Spicy',
  categoryId: 'cooking',
  durationMinutes: 30,
  tags: [],
  markdown: '---\r\ntitle: แกง\r\n---\r\n- [ ] a\n- [x] b\n',
};

function addTemplate(): Template {
  const template = templates.get(templates.create([input])[0] ?? '');
  if (!template) throw new Error('Nothing was created');
  return template;
}

const start = (template = addTemplate(), checked = [false, false]) =>
  repository.start(template, checked);
const ticks = (id: string) => repository.listItems(id).map((item) => item.checkedAt !== null);
const toggle = (id: string, position: number, completeWhenAllChecked = false) =>
  repository.toggleItem(id, position, { completeWhenAllChecked });

describe('start', () => {
  it('copies the template, with ticks as written', () => {
    const template = addTemplate();
    const id = start(template, [false, true]);
    expect(repository.get(id)).toMatchObject({
      templateId: template.id,
      templateRevision: 1,
      latestRevision: 1,
      title: 'Curry',
      description: 'Spicy',
      categoryId: 'cooking',
      durationMinutes: 30,
      markdown: input.markdown,
      status: 'in_progress',
      finishedAt: null,
    });
    expect(ticks(id)).toEqual([false, true]);
  });

  it('saves nothing if a checkbox cannot be saved', () => {
    const template = addTemplate();
    const broken = createActivityRepository(db, { createId: () => 'same', readChecks: () => [] });
    expect(() => broken.start(template, [false, false])).toThrow();
    expect(db.select().from(activities).all()).toHaveLength(0);
    expect(db.select().from(checklistItems).all()).toHaveLength(0);
  });

  it('keeps separate ticks for two activities from one template', () => {
    const template = addTemplate();
    const [first, second] = [start(template), start(template)];
    toggle(first, 0);
    expect(ticks(first)).toEqual([true, false]);
    expect(ticks(second)).toEqual([false, false]);
  });
});

it('leaves activities alone when their template is edited or deleted', () => {
  const template = addTemplate();
  const id = start(template);
  toggle(id, 1);

  templates.update(template.id, { ...input, title: 'New', markdown: 'new' });
  expect(repository.get(id)).toMatchObject({
    title: 'Curry',
    markdown: input.markdown,
    templateRevision: 1,
    latestRevision: 2,
  });

  templates.delete(template.id);
  expect(repository.get(id)).toMatchObject({
    templateId: null,
    latestRevision: null,
    title: 'Curry',
  });
  expect(ticks(id)).toEqual([false, true]);
});

it('unticks only the given checkboxes, and none once it is finished', () => {
  const id = start(addTemplate(), [true, true]);
  repository.clearItems(id, [1]);
  expect(ticks(id)).toEqual([true, false]);
  repository.complete(id);
  repository.clearItems(id, [0]);
  expect(ticks(id)).toEqual([true, false]);
});

describe('finishing', () => {
  it.each(['complete', 'skip'] as const)('can %s and reopen without losing ticks', (action) => {
    const id = start();
    toggle(id, 0);
    repository[action](id);
    const finished = repository.get(id);
    expect(finished?.status).toBe(action === 'skip' ? 'skipped' : 'completed');
    expect(finished?.finishedAt).toBeInstanceOf(Date);

    repository.reopen(id);
    expect(repository.get(id)).toMatchObject({ status: 'in_progress', finishedAt: null });
    expect(ticks(id)).toEqual([true, false]);
  });

  it('locks the checkboxes and keeps the first result', () => {
    const id = start();
    repository.skip(id);
    const { finishedAt } = repository.get(id) ?? {};
    toggle(id, 0);
    repository.complete(id);
    expect(ticks(id)).toEqual([false, false]);
    expect(repository.get(id)).toMatchObject({ status: 'skipped', finishedAt });
  });

  it('skips several at once, and leaves out an unknown one', () => {
    const [first, second] = [start(), start()];
    const status = () => [first, second].map((id) => repository.get(id)?.status);
    expect(() => repository.skipAll([first, 'nothing_2027-01-01'])).not.toThrow();
    expect(status()).toEqual(['skipped', 'in_progress']);
    repository.skipAll([first, second]);
    expect(status()).toEqual(['skipped', 'skipped']);
    repository.reopen(second);
    expect(status()).toEqual(['skipped', 'in_progress']);
  });

  it('does not complete when everything is ticked, unless asked to', () => {
    const id = start();
    toggle(id, 0);
    toggle(id, 1);
    expect(repository.get(id)?.status).toBe('in_progress');

    toggle(id, 1, true);
    expect(repository.get(id)?.status).toBe('in_progress');
    toggle(id, 1, true);
    expect(repository.get(id)?.status).toBe('completed');
  });
});

it('finds activities in progress and the latest for a template', () => {
  const template = addTemplate();
  const [first, second, third] = [start(template), start(template), start()];
  toggle(second, 0);

  const inProgress = () => repository.listInProgress().map((activity) => activity.id);
  expect(inProgress()).toEqual([third, second, first]);
  expect(repository.findLatest(template.id)).toMatchObject({
    current: { id: second, totalItems: 2, checkedItems: 1 },
    finished: undefined,
  });

  repository.complete(second);
  repository.skip(first);
  expect(inProgress()).toEqual([third]);
  expect(repository.findLatest(template.id)).toMatchObject({
    current: undefined,
    finished: { id: first, status: 'skipped' },
  });
});

it('counts nothing for an activity without checkboxes', () => {
  start(addTemplate(), []);
  expect(repository.listInProgress()).toMatchObject([{ totalItems: 0, checkedItems: 0 }]);
});

describe('planning', () => {
  const plan = { start: '2026-12-29T18:00', end: '2026-12-29T19:00', timeZone: 'Asia/Bangkok' };
  const later = { start: '2026-12-30T23:00', end: '2026-12-31T01:00', timeZone: 'Asia/Tokyo' };
  const columns = ({ start, end, timeZone }: typeof plan) => ({
    plannedStart: start,
    plannedEnd: end,
    plannedTimeZone: timeZone,
  });
  const schedule = (template = addTemplate()) =>
    repository.schedule(template, [false, true], plan, 10);

  it('copies the template without starting it', () => {
    const template = addTemplate();
    const id = schedule(template);
    templates.update(template.id, { ...input, title: 'New' });
    templates.delete(template.id);

    expect(repository.get(id)).toMatchObject({
      title: 'Curry',
      markdown: input.markdown,
      status: 'planned',
      startedAt: null,
      finishedAt: null,
      ...columns(plan),
    });
    expect(ticks(id)).toEqual([false, true]);
    expect(repository.listPlanned()).toMatchObject([{ id, totalItems: 2, checkedItems: 1 }]);
    expect(repository.listInProgress()).toEqual([]);
  });

  it('is not shown as the latest finished activity', () => {
    const template = addTemplate();
    schedule(template);
    expect(repository.findLatest(template.id)).toEqual({ current: undefined, finished: undefined });
  });

  it('locks the checkboxes and Complete until it starts', () => {
    const id = schedule();
    toggle(id, 0);
    repository.complete(id);
    expect(repository.get(id)?.status).toBe('planned');
    expect(ticks(id)).toEqual([false, true]);

    repository.startPlanned(id);
    toggle(id, 0);
    expect(repository.get(id)).toMatchObject({ status: 'in_progress', ...columns(plan) });
    expect(repository.get(id)?.startedAt).toBeInstanceOf(Date);
    expect(ticks(id)).toEqual([true, true]);
    expect(repository.listPlanned()).toEqual([]);
  });

  it('keeps the first start time when Start is tapped twice', () => {
    const id = schedule();
    repository.startPlanned(id);
    const { startedAt } = repository.get(id) ?? {};
    repository.startPlanned(id);
    expect(repository.get(id)?.startedAt).toEqual(startedAt);
  });

  it('changes the plan only until it starts', () => {
    const id = schedule();
    repository.changePlan(id, later, null);
    expect(repository.get(id)).toMatchObject({ ...columns(later), reminderMinutes: null });

    repository.startPlanned(id);
    expect(() => repository.changePlan(id, plan, 10)).toThrow('started');
    expect(repository.get(id)).toMatchObject(columns(later));
  });

  it('completes without Start, keeps the ticks, and reopens as it was', () => {
    const [untouched, started] = [schedule(), schedule()];
    repository.startPlanned(started);
    for (const id of [untouched, started]) {
      repository.completeNow(id);
      expect(repository.get(id)?.status).toBe('completed');
      expect(repository.get(id)?.finishedAt).toBeInstanceOf(Date);
      expect(ticks(id)).toEqual([false, true]);
    }
    expect(repository.get(untouched)?.startedAt).toBeNull();

    // The first result stays.
    repository.skip(untouched);
    expect(repository.get(untouched)?.status).toBe('completed');

    repository.reopen(untouched);
    repository.reopen(started);
    expect(repository.get(untouched)).toMatchObject({ status: 'planned', ...columns(plan) });
    expect(repository.get(started)?.status).toBe('in_progress');
  });

  it('reopens as it was before it was skipped', () => {
    const [untouched, started] = [schedule(), schedule()];
    repository.startPlanned(started);
    for (const id of [untouched, started]) {
      repository.skip(id);
      expect(repository.get(id)?.status).toBe('skipped');
      repository.reopen(id);
      repository.reopen(id);
    }
    expect(repository.get(untouched)).toMatchObject({ status: 'planned', finishedAt: null });
    expect(repository.get(untouched)).toMatchObject(columns(plan));
    expect(repository.get(started)?.status).toBe('in_progress');
  });

  it('keeps its time when updated from the template', () => {
    const template = addTemplate();
    const id = schedule(template);
    templates.update(template.id, { ...input, title: 'New', durationMinutes: 90 });
    const latest = templates.get(template.id);
    if (!latest) throw new Error('Missing test data');
    repository.updateFromTemplate(id, latest, [{ checkedAt: null }]);
    expect(repository.get(id)).toMatchObject({ title: 'New', status: 'planned', ...columns(plan) });
    expect(repository.get(id)?.reminderMinutes).toBe(10);
    expect(ticks(id)).toEqual([false]);
  });

  it('lists everything planned between two clock times, whatever its status', () => {
    const [skipped, moved, planned] = [schedule(), schedule(), schedule()];
    start();
    repository.skip(skipped);
    repository.changePlan(moved, later, null);
    const between = (from: string, to: string) =>
      repository.listPlannedBetween(from, to).map(({ id }) => id);
    expect(between(plan.start, later.start)).toEqual([skipped, planned]);
    expect(between(plan.start, '2027-01-01T00:00')).toEqual([skipped, planned, moved]);
    // One that is under way counts too, however long ago it began.
    expect(between('2026-12-29T18:01', later.start)).toEqual([skipped, planned]);
    expect(between(plan.end, later.start)).toEqual([]);
  });

  it('lists what was finished since a moment', () => {
    const [first, second] = [schedule(), start()];
    repository.skip(first);
    repository.complete(second);
    const since = repository.get(first)?.finishedAt ?? new Date(NaN);
    const finished = (from: Date) => repository.listFinishedSince(from).map(({ id }) => id);
    expect(finished(since)).toEqual([second, first]);
    expect(finished(new Date(since.getTime() + 1))).toEqual([second]);
  });
});

describe('updateFromTemplate', () => {
  it('replaces the content and moves the items that were kept', () => {
    const template = addTemplate();
    const id = start(template);
    toggle(id, 0);
    const [a, b] = repository.listItems(id);
    templates.update(template.id, { ...input, title: 'New' });
    const latest = templates.get(template.id);
    if (!latest || !a || !b) throw new Error('Missing test data');

    repository.updateFromTemplate(id, latest, [
      { id: b.id, checkedAt: b.checkedAt },
      { checkedAt: null },
      { id: a.id, checkedAt: a.checkedAt },
    ]);

    expect(repository.get(id)).toMatchObject({ title: 'New', templateRevision: 2 });
    expect(ticks(id)).toEqual([false, false, true]);
    expect(repository.listItems(id)[2]).toEqual({ ...a, position: 2 });
  });

  it('refuses to change a finished activity', () => {
    const template = addTemplate();
    const id = start(template);
    repository.complete(id);
    expect(() => repository.updateFromTemplate(id, template, [])).toThrow('finished');
    expect(ticks(id)).toHaveLength(2);
  });
});

describe('activities without a template', () => {
  const plan = { start: '2026-12-29T18:00', end: '2026-12-29T18:30', timeZone: 'Asia/Bangkok' };
  const content = { title: 'ซื้อของ', categoryId: 'other', markdown: '- [ ] นม\n- [x] ไข่\n' };
  const schedule = () => repository.scheduleOwn(content, [false, true], plan, null);
  const get = (id: string) => {
    const activity = repository.get(id);
    if (!activity) throw new Error('Nothing was saved');
    return activity;
  };

  it('are planned with what the user wrote', () => {
    const id = schedule();
    expect(get(id)).toMatchObject({
      ...content,
      templateId: null,
      status: 'planned',
      plannedStart: plan.start,
      plannedEnd: plan.end,
      reminderMinutes: null,
    });
    expect(isOwn(get(id))).toBe(true);
    expect(ticks(id)).toEqual([false, true]);
    expect(repository.listPlanned()).toMatchObject([{ id, totalItems: 2, checkedItems: 1 }]);
  });

  it('are told apart from a copy whose template was deleted', () => {
    const template = addTemplate();
    const id = start(template);
    templates.delete(template.id);
    expect(get(id).templateId).toBeNull();
    expect(isOwn(get(id))).toBe(false);
  });

  it('can be changed before and after starting, and keep their plan', () => {
    const id = schedule();
    repository.changeOwn(id, { ...content, title: 'New' }, [{ checkedAt: null }]);
    expect(get(id)).toMatchObject({ title: 'New', status: 'planned', plannedStart: plan.start });
    expect(ticks(id)).toEqual([false]);

    repository.startPlanned(id);
    repository.changeOwn(id, { ...content, markdown: 'No steps' }, []);
    expect(get(id)).toMatchObject({ markdown: 'No steps', status: 'in_progress' });
    expect(ticks(id)).toEqual([]);
  });

  it('cannot be changed when finished', () => {
    const id = schedule();
    repository.startPlanned(id);
    repository.complete(id);
    expect(() => repository.changeOwn(id, { ...content, title: 'New' }, [])).toThrow('finished');
    expect(get(id).title).toBe(content.title);
    expect(ticks(id)).toHaveLength(2);
  });

  it('and copies of a template are only changed in their own way', () => {
    const template = addTemplate();
    const copy = start(template);
    const own = schedule();
    expect(() => repository.updateFromTemplate(own, template, [])).toThrow();
    expect(get(own).title).toBe(content.title);
    // The user's own text ends the link with the template.
    repository.changeOwn(copy, content, []);
    expect(get(copy)).toMatchObject({ title: content.title, templateId: null });
    expect(isOwn(get(copy))).toBe(true);
    expect(() => repository.updateFromTemplate(copy, template, [])).toThrow();
  });
});

it('deletes an activity with its checklist, but not its template', () => {
  const template = addTemplate();
  repository.delete(start(template));
  expect(db.get(sql`SELECT count(*) AS total FROM checklist_items`)).toEqual({ total: 0 });
  expect(templates.get(template.id)).toBeDefined();
});

it('reads the texts of those with a picture, also of a repeat', () => {
  const plan = { start: '2027-01-01T18:00', end: '2027-01-01T19:00', timeZone: 'Asia/Bangkok' };
  const own = (markdown: string) => ({ title: 'Run', categoryId: 'exercise', markdown });
  const picture = '![](photo:0f0f0f0f)';
  const once = repository.scheduleOwn(own(picture), [], plan, null, null);
  const plain = repository.scheduleOwn(own('Run'), [], plan, null, null);
  const daily = { pattern: { unit: 'day', interval: 1 }, endDate: null } as const;
  const first = repository.scheduleOwn(own(picture), [], plan, null, daily);
  const later = first.replace('2027-01-01', '2027-01-05');
  const before = first.replace('2027-01-01', '2026-12-05');
  repository.skip(first);

  expect(repository.listTextsWithPhotos([])).toEqual(new Map());
  const found = repository.listTextsWithPhotos([once, plain, first, later, before, 'gone']);
  expect([...found.keys()].sort()).toEqual([once, first, later].sort());
  expect(found.get(later)).toBe(picture);
});

describe('more categories', () => {
  const own = {
    title: 'Badminton',
    categoryId: 'exercise',
    moreCategories: 'family-friends,fun',
    markdown: '',
  };
  const day = (date: string) => ({
    start: `${date}T18:00`,
    end: `${date}T19:00`,
    timeZone: 'Asia/Bangkok',
  });

  it('are found in the history under each of them, but not by a part of a name', () => {
    const id = repository.scheduleOwn(own, [], day('2027-01-05'), null);
    repository.completeNow(id);
    const found = (categoryId: string) => repository.listFinished({ categoryId }, 9).length;
    expect(['exercise', 'family-friends', 'fun'].map(found)).toEqual([1, 1, 1]);
    expect(['family', 'friends', 'work'].map(found)).toEqual([0, 0, 0]);
  });

  it('stay in a copy, a repeat and every date of it', () => {
    const id = repository.scheduleOwn(own, [], day('2027-01-05'), null);
    const copy = repository.scheduleCopy(id, '', day('2027-01-06'), null);
    const daily = { pattern: { unit: 'day', interval: 1 }, endDate: null } as const;
    const first = repository.startRepeating(id, day('2027-01-05'), null, daily);
    for (const each of [copy, first]) {
      expect(repository.get(each)?.moreCategories).toBe('family-friends,fun');
    }
    // A date that was skipped and reopened follows the repeat again.
    repository.skip(first);
    repository.reopen(first);
    expect(repository.get(first)).toMatchObject({
      hasRow: false,
      moreCategories: 'family-friends,fun',
    });
  });

  it('come from the template, and can be taken away', () => {
    const [templateId = ''] = templates.create([{ ...input, moreCategories: 'fun' }]);
    const template = templates.get(templateId);
    if (!template) throw new Error('Nothing was created');
    const id = repository.start(template, []);
    expect(repository.get(id)?.moreCategories).toBe('fun');
    repository.changeOwn(id, { ...own, moreCategories: undefined }, []);
    expect(repository.get(id)).toMatchObject({ categoryId: 'exercise', moreCategories: '' });
  });
});
