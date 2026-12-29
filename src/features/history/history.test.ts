import { migrateDatabase } from '@/db/migrate';
import {
  createActivityRepository,
  type ActivityRepository,
  type ActivitySummary,
} from '@/db/repositories/activity-repository';
import {
  createTemplateRepository,
  type TemplateRepository,
} from '@/db/repositories/template-repository';
import { createTestDatabase } from '@/test/test-database';

import { groupByDay } from './history';

let repository: ActivityRepository;
let templates: TemplateRepository;
let now = new Date(0);

beforeEach(async () => {
  const db = createTestDatabase();
  await migrateDatabase(db);
  let id = 0;
  const dependencies = {
    createId: () => `id-${++id}`,
    readChecks: () => [],
    now: () => now,
  };
  repository = createActivityRepository(db, dependencies);
  templates = createTemplateRepository(db, dependencies);
});

function addTemplate(title: string, categoryId = 'cooking', markdown = '- [ ] a\n- [ ] b') {
  const input = { title, description: '', categoryId, durationMinutes: null, tags: [], markdown };
  const template = templates.get(templates.create([input])[0] ?? '');
  if (!template) throw new Error('Nothing was created');
  return template;
}
/** Starts it without a planned time and finishes it at this moment. */
function finish(
  template: ReturnType<typeof addTemplate>,
  time: string,
  status: 'completed' | 'skipped' = 'completed',
) {
  now = new Date(time);
  const id = repository.start(template, [true, false]);
  if (status === 'completed') repository.complete(id);
  else repository.skip(id);
  return id;
}
const titles = (activities: ActivitySummary[]) => activities.map(({ title }) => title);

describe('finished activities', () => {
  it('are listed latest first, without those still to do', () => {
    const [curry, soup] = [addTemplate('Curry'), addTemplate('Soup')];
    finish(curry, '2027-01-01T10:00Z');
    finish(soup, '2027-01-02T10:00Z', 'skipped');
    repository.start(curry, []);
    const listed = repository.listFinished({}, 10);
    expect(titles(listed)).toEqual(['Soup', 'Curry']);
    expect(listed[0]).toMatchObject({ totalItems: 2, checkedItems: 1, plannedStart: null });
    expect(titles(repository.listFinished({}, 1))).toEqual(['Soup']);
  });

  it('stay after their template is deleted, and can be opened', () => {
    const curry = addTemplate('Curry');
    const id = finish(curry, '2027-01-01T10:00Z');
    templates.delete(curry.id);
    expect(titles(repository.listFinished({}, 10))).toEqual(['Curry']);
    expect(repository.get(id)).toMatchObject({ templateId: null, status: 'completed' });
  });

  it('can be filtered', () => {
    const [curry, run] = [
      addTemplate('แกงเขียวหวาน'),
      addTemplate('Run', 'exercise', '100% effort'),
    ];
    finish(curry, '2027-01-01T10:00Z');
    finish(curry, '2027-01-02T10:00Z', 'skipped');
    finish(run, '2027-01-03T10:00Z');
    const count = (filter: Parameters<ActivityRepository['listFinished']>[0]) =>
      repository.listFinished(filter, 10).length;
    expect(count({ status: 'skipped' })).toBe(1);
    expect(count({ categoryId: 'exercise' })).toBe(1);
    expect(count({ templateId: curry.id })).toBe(2);
    expect(count({ templateId: curry.id, status: 'completed' })).toBe(1);
    expect(count({ search: ' เขียว ' })).toBe(2);
    expect(count({ search: '100%' })).toBe(1);
    expect(count({ search: '1%0' })).toBe(0);
    expect(repository.countFinished(curry.id)).toBe(2);
  });
});

describe('days', () => {
  it('are those of the phone, with the latest first', () => {
    const curry = addTemplate('Curry');
    // 23:59 and 00:00 in Bangkok, and an earlier year.
    finish(curry, '2026-01-01T10:00Z');
    finish(curry, '2027-01-01T16:59Z');
    finish(curry, '2027-01-01T17:00Z');
    finish(curry, '2027-01-02T03:00Z');
    const listed = repository.listFinished({}, 10);
    const days = (timeZone: string) =>
      groupByDay(listed, timeZone).map(({ date, data }) => [date, data.length]);
    expect(days('Asia/Bangkok')).toEqual([
      ['2027-01-02', 2],
      ['2027-01-01', 1],
      ['2026-01-01', 1],
    ]);
    expect(days('UTC')).toEqual([
      ['2027-01-02', 1],
      ['2027-01-01', 2],
      ['2026-01-01', 1],
    ]);
  });
});
