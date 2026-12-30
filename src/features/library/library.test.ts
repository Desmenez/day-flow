import { migrateDatabase } from '@/db/migrate';
import {
  createActivityRepository,
  type ActivityRepository,
  type Plan,
} from '@/db/repositories/activity-repository';
import { occurrenceId, readOccurrenceId, type Repeat } from '@/db/repositories/occurrences';
import {
  createTemplateRepository,
  type TemplateRepository,
} from '@/db/repositories/template-repository';
import { createRepeatReader } from '@/features/activities/repeats';
import { createTestDatabase } from '@/test/test-database';

import { groupPlans, lastChanged, onePerRepeat, planItem, plansIn, templateItem } from './library';

let repository: ActivityRepository;
let templates: TemplateRepository;
let clock = 0;

beforeEach(async () => {
  const db = createTestDatabase();
  await migrateDatabase(db);
  let id = 0;
  clock = 0;
  const dependencies = { createId: () => `id-${++id}`, now: () => new Date(++clock) };
  repository = createActivityRepository(db, { ...dependencies, readChecks: () => [] });
  templates = createTemplateRepository(db, dependencies);
});

const timeZone = 'Asia/Bangkok';
const daily: Repeat = { pattern: { unit: 'day', interval: 1 }, endDate: null };
const jan = (day: number) => `2027-01-${String(day).padStart(2, '0')}`;
const on = (date: string, start = '18:00', end = '19:00'): Plan => ({
  start: `${date}T${start}`,
  end: `${date}T${end}`,
  timeZone,
});
const at = (day: number, time: string) => new Date(`${jan(day)}T${time}:00+07:00`);
const own = (title: string) => ({ title, categoryId: 'other', markdown: '' });
const add = (title: string, plan: Plan, repeat: Repeat | null = null) =>
  repository.scheduleOwn(own(title), [], plan, null, repeat);

const listPlans = (now: Date) =>
  onePerRepeat(
    [...repository.listInProgress(), ...createRepeatReader(repository).listCurrent(now)],
    now,
  );

describe('a repeat', () => {
  it('is one line with its next date, also when an earlier one was not done', () => {
    add('Run', on(jan(1)), daily);
    expect(listPlans(at(3, '08:00')).map(({ occurrenceDate }) => occurrenceDate)).toEqual([jan(3)]);
    expect(listPlans(at(3, '20:00')).map(({ occurrenceDate }) => occurrenceDate)).toEqual([jan(4)]);
  });

  it('is the date that was started', () => {
    const seriesId = readOccurrenceId(add('Run', on(jan(1)), daily))?.seriesId ?? '';
    repository.startPlanned(occurrenceId(seriesId, jan(3)));
    expect(listPlans(at(3, '18:30'))).toMatchObject([
      { occurrenceDate: jan(3), status: 'in_progress' },
    ]);
  });

  it('is its last date when no other is left', () => {
    add('Run', on(jan(1)), { ...daily, endDate: jan(2) });
    expect(listPlans(at(5, '08:00')).map(({ occurrenceDate }) => occurrenceDate)).toEqual([jan(2)]);
  });
});

it('groups plans by day and month, with what is not finished first', () => {
  add('March', on('2027-03-03'));
  add('Later', on(jan(20)));
  add('Tomorrow', on(jan(6)));
  add('Tonight', on(jan(5)));
  add('Overdue', on(jan(4)));
  repository.startPlanned(add('Started', on(jan(5), '19:00', '20:00')));
  const now = at(5, '08:00');
  const groups = groupPlans(listPlans(now), now, timeZone);
  expect(groups.map(({ key, data }) => [key, ...data.map(({ title }) => title)])).toEqual([
    ['notFinished', 'Overdue', 'Started'],
    ['today', 'Tonight'],
    ['tomorrow', 'Tomorrow'],
    ['2027-01', 'Later'],
    ['2027-03', 'March'],
  ]);
});

it('has a trip that is under way today', () => {
  add('Trip', { start: `${jan(3)}T08:00`, end: `${jan(8)}T20:00`, timeZone });
  const now = at(5, '08:00');
  expect(groupPlans(listPlans(now), now, timeZone)).toMatchObject([{ key: 'today' }]);
});

it('lists what changed last, of plans and templates together', () => {
  const first = add('First', on(jan(5)));
  const input = { ...own('Template'), description: '', durationMinutes: null, tags: [] };
  templates.create([input]);
  add('Second', on(jan(6)));
  const read = () =>
    lastChanged(
      [
        ...listPlans(at(1, '08:00')).map(planItem),
        ...templates.list().map((template) => templateItem(template)),
      ],
      2,
    ).map((item) => (item.kind === 'plan' ? item.activity.title : item.template.title));
  expect(read()).toEqual(['Second', 'Template']);
  repository.changeOwn(first, own('First again'), []);
  expect(read()).toEqual(['First again', 'Second']);
});

describe('searching plans', () => {
  it('looks in the title and the text, also of repeats without a row', () => {
    const tea = add('Tea', on(jan(5)));
    const run = repository.scheduleOwn(
      { ...own('Run'), markdown: 'Bring green shoes' },
      [],
      on(jan(1)),
      null,
      daily,
    );
    const ids = [tea, run];
    expect([...repository.listMatching(ids, 'GREEN')]).toEqual([run]);
    expect([...repository.listMatching(ids, 'tea')]).toEqual([tea]);
    expect(repository.listMatching(ids, ' ').size).toBe(2);
    expect(repository.listMatching(ids, 'nothing').size).toBe(0);
  });

  it('uses the own text of a date that was changed', () => {
    const run = add('Run', on(jan(1)), daily);
    repository.changeOwn(run, own('Swim'), []);
    expect(repository.listMatching([run], 'run').size).toBe(0);
    expect(repository.listMatching([run], 'swim').size).toBe(1);
  });
});

describe('a copy of an activity', () => {
  it('has the same text at another time, also after the first one was finished', () => {
    const id = add('Tea', on(jan(5)));
    repository.completeNow(id);
    const copy = repository.scheduleCopy(id, 'New text', on(jan(9)), 10, null, true, true);
    expect(repository.get(copy)).toMatchObject({
      title: 'Tea',
      markdown: 'New text',
      status: 'planned',
      plannedStart: `${jan(9)}T18:00`,
      reminderMinutes: 10,
      isEvent: true,
      isAlarm: true,
    });
    expect(repository.get(id)?.status).toBe('completed');
    expect(repository.countCompleted()).toBe(1);
  });

  it('can be made of a date of a repeat without a row, and does not repeat', () => {
    const run = add('Run', on(jan(1)), daily);
    const copy = repository.scheduleCopy(run, '', on(jan(9)), null);
    expect(repository.get(copy)).toMatchObject({ title: 'Run', seriesId: null });
  });
});

it('puts a plan in every group it belongs to', () => {
  add('Once', on(jan(9)));
  repository.scheduleOwn(own('Trip'), [], on(jan(8)), null, null, true);
  repository.scheduleOwn(own('Birthday'), [], on(jan(7)), null, daily, true);
  repository.scheduleOwn(own('Over'), [], on(jan(2)), null, null, true);
  const now = at(5, '08:00');
  const titles = (group: 'scheduled' | 'events' | 'repeats') =>
    plansIn(group, listPlans(now), now).map(({ title }) => title);
  expect(titles('scheduled')).toEqual(['Over', 'Birthday', 'Trip', 'Once']);
  expect(titles('events')).toEqual(['Birthday', 'Trip']);
  expect(titles('repeats')).toEqual(['Birthday']);
});
