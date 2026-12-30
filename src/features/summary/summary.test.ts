import { migrateDatabase } from '@/db/migrate';
import {
  createActivityRepository,
  type ActivityRepository,
  type Plan,
} from '@/db/repositories/activity-repository';
import { occurrenceId, readOccurrenceId, type Repeat } from '@/db/repositories/occurrences';
import { createTemplateRepository } from '@/db/repositories/template-repository';
import { createRepeatReader } from '@/features/activities/repeats';
import { createTestDatabase } from '@/test/test-database';

import { createSummaryReader, datesOf, partOf, sumOf } from './summary';

const SUNDAY = 1;
const MONDAY = 2;
const ZONE = 'Asia/Bangkok';
const daily: Repeat = { pattern: { unit: 'day', interval: 1 }, endDate: null };

let repository: ActivityRepository;
let read: ReturnType<typeof createSummaryReader>;
let start: (title: string, durationMinutes: number | null) => string;
let now = new Date(0);

const jan = (day: number) => `2027-01-${String(day).padStart(2, '0')}`;
const at = (day: number, time: string) => new Date(`${jan(day)}T${time}:00+07:00`);
const on = (day: number, from: string, to: string, lastDay = day): Plan => ({
  start: `${jan(day)}T${from}`,
  end: `${jan(lastDay)}T${to}`,
  timeZone: ZONE,
});
const recipe = (kcal: number) => `### Nutrition

| Energy | Protein | Carbs | Fat |
| --- | --- | --- | --- |
| ${kcal} kcal | 23 g | 84 g | 14 g |`;

beforeEach(async () => {
  const db = createTestDatabase();
  await migrateDatabase(db);
  let id = 0;
  const dependencies = { createId: () => `id-${++id}`, readChecks: () => [], now: () => now };
  repository = createActivityRepository(db, dependencies);
  const templates = createTemplateRepository(db, dependencies);
  start = (title, durationMinutes) => {
    const input = {
      title,
      description: '',
      categoryId: 'study',
      durationMinutes,
      tags: [],
      markdown: '',
    };
    const template = templates.get(templates.create([input])[0] ?? '');
    if (!template) throw new Error('Nothing was created');
    return repository.start(template, []);
  };
  read = createSummaryReader(repository, createRepeatReader(repository));
  now = new Date(0);
});

function add(title: string, plan: Plan, categoryId = 'reading', markdown = '', repeat?: Repeat) {
  return repository.scheduleOwn({ title, categoryId, markdown }, [], plan, null, repeat ?? null);
}
/** Starts and completes it at these moments. */
function work(id: string, from: Date, to: Date) {
  now = from;
  repository.startPlanned(id);
  now = to;
  repository.complete(id);
}
const doneNow = (id: string, moment: Date) => {
  now = moment;
  repository.completeNow(id);
};
/** The week from Sunday 3 to Saturday 9 January 2027. */
const week = (today = 9) =>
  read(datesOf('week', jan(5), SUNDAY), { today: jan(today), timeZone: ZONE });

describe('dates', () => {
  it('are a week from the first weekday', () => {
    expect(datesOf('week', jan(5), SUNDAY)).toEqual([3, 4, 5, 6, 7, 8, 9].map(jan));
    expect(datesOf('week', jan(3), MONDAY).at(-1)).toBe(jan(3));
  });
  it('are only those of the month', () => {
    const february = datesOf('month', '2028-02-10', SUNDAY);
    expect([february[0], february.at(-1), february.length]).toEqual([
      '2028-02-01',
      '2028-02-29',
      29,
    ]);
  });
});

describe('time', () => {
  it('is from Start to Complete', () => {
    work(add('Read', on(4, '20:00', '20:30')), at(4, '20:05'), at(4, '20:50'));
    expect(week().minutes).toEqual([0, 45, 0, 0, 0, 0, 0]);
  });

  it('is the planned time without Start, right after it, or if it stayed open', () => {
    doneNow(add('A', on(4, '20:00', '20:30')), at(4, '20:40'));
    work(add('B', on(5, '20:00', '20:20')), at(5, '20:15'), new Date(+at(5, '20:15') + 20_000));
    work(add('C', on(6, '20:00', '20:40')), at(6, '20:00'), at(7, '08:00'));
    work(add('D', on(8, '20:00', '20:30')), at(8, '20:00'), at(8, '21:00'));
    expect(week().minutes).toEqual([0, 30, 20, 40, 0, 60, 0]);
  });

  it('belongs to the planned day, also if it was completed after midnight or days later', () => {
    work(add('Film', on(4, '23:00', '01:00', 5)), at(4, '23:00'), at(5, '01:00'));
    doneNow(add('Late', on(3, '10:00', '10:15')), at(6, '10:00'));
    expect(week().minutes).toEqual([15, 120, 0, 0, 0, 0, 0]);
  });

  it('has what was done without a plan', () => {
    now = at(4, '10:00');
    const known = start('Lesson', 30);
    const unknown = start('Lesson 2', null);
    now = at(4, '10:25');
    repository.complete(known);
    repository.complete(unknown);
    now = at(5, '10:00');
    const forgotten = start('Lesson 2', null);
    now = at(7, '10:00');
    repository.complete(forgotten);
    expect(week()).toMatchObject({ minutes: [0, 50, 0, 0, 0, 0, 0], done: 3, total: 3 });
  });

  it('leaves out trips and other weeks', () => {
    doneNow(add('Trip', on(4, '08:00', '18:00', 6)), at(6, '18:00'));
    doneNow(add('Before', on(2, '23:00', '23:59')), at(3, '00:10'));
    doneNow(add('After', on(10, '00:00', '01:00')), at(10, '01:00'));
    expect(week(12)).toMatchObject({ done: 0, total: 0, categories: [] });
  });
});

describe('what was done', () => {
  it('counts skipped ones and those that are over, but not what is still open', () => {
    const first = add('Read', on(3, '20:00', '20:30'), 'reading', '', daily);
    const seriesId = readOccurrenceId(first)?.seriesId ?? '';
    const date = (day: number) => occurrenceId(seriesId, jan(day));
    doneNow(date(3), at(3, '20:30'));
    doneNow(date(4), at(4, '20:30'));
    repository.skip(date(5));
    // The 6th was missed, and today is the 7th.
    expect(week(7)).toMatchObject({ done: 2, total: 4 });
    expect(week(7).categories[0]?.plans).toMatchObject([
      { plan: { title: 'Read', done: 2, total: 4, minutes: [30, 30, 0, 0, 0, 0, 0] } },
    ]);
  });

  it('puts the same plan on one line, and those with the most time first', () => {
    doneNow(add('Gym', on(4, '18:00', '19:00'), 'exercise'), at(4, '19:00'));
    doneNow(add(' gym', on(6, '18:00', '19:00'), 'exercise'), at(6, '19:00'));
    doneNow(add('Walk', on(6, '07:00', '10:00'), 'exercise'), at(6, '10:00'));
    doneNow(add('Novel', on(6, '20:00', '20:10')), at(6, '20:10'));
    repository.skip(add('Lesson', on(6, '12:00', '13:00'), 'study'));
    const { categories, done, total } = week();
    expect(categories.map(({ categoryId }) => categoryId)).toEqual(['exercise', 'reading']);
    expect(categories[0]?.plans.map(({ plan }) => [plan.title, plan.done])).toEqual([
      ['Walk', 1],
      ['Gym', 2],
    ]);
    expect([done, total]).toEqual([4, 5]);
  });

  it('is by the clock of the phone', () => {
    // 01:00 on the 5th in Bangkok is still the 4th in London.
    doneNow(add('Read', on(5, '01:00', '02:00')), at(5, '02:00'));
    const summary = read(datesOf('week', jan(5), SUNDAY), {
      today: jan(9),
      timeZone: 'Europe/London',
    });
    expect(summary.minutes).toEqual([0, 60, 0, 0, 0, 0, 0]);
  });
});

describe('calories', () => {
  it('are those of what was completed', () => {
    const first = add('Smoothie', on(3, '07:00', '07:20'), 'meals', recipe(600), daily);
    const seriesId = readOccurrenceId(first)?.seriesId ?? '';
    doneNow(occurrenceId(seriesId, jan(3)), at(3, '07:20'));
    doneNow(occurrenceId(seriesId, jan(4)), at(4, '07:20'));
    doneNow(add('Curry', on(4, '18:00', '18:30'), 'cooking', recipe(550)), at(4, '18:30'));
    repository.skip(add('Cake', on(4, '19:00', '19:30'), 'cooking', recipe(900)));
    const summary = week();
    expect(summary.energy).toEqual([600, 1150, 0, 0, 0, 0, 0]);
    expect(summary.withoutEnergy).toBe(0);
    expect(summary.categories.map(({ energy }) => sumOf(energy))).toEqual([1200, 550]);
  });

  it('say how many food plans have none', () => {
    doneNow(add('Lunch', on(4, '12:00', '12:30'), 'meals', '- [ ] 190 kcal'), at(4, '12:30'));
    doneNow(add('Read', on(4, '20:00', '20:30')), at(4, '20:30'));
    expect(week()).toMatchObject({ withoutEnergy: 1, energy: [0, 0, 0, 0, 0, 0, 0] });
  });
});

describe('several categories', () => {
  const addShared = (title: string, plan: Plan, categoryId: string, moreCategories: string) =>
    repository.scheduleOwn(
      { title, categoryId, moreCategories, markdown: recipe(301) },
      [],
      plan,
      null,
    );

  it('divides whole minutes, which stay the same together', () => {
    expect([0, 1, 2].map((index) => partOf(50, 3, index))).toEqual([17, 17, 16]);
    expect([0, 1].map((index) => partOf(0, 2, index))).toEqual([0, 0]);
  });

  it('shares the time, and the plan keeps all of it', () => {
    doneNow(addShared('Cook', on(4, '18:00', '18:25'), 'meals', 'family-friends'), at(4, '19:00'));
    doneNow(add('Call', on(5, '18:00', '18:10'), 'family-friends'), at(5, '19:00'));
    const summary = week();
    expect(summary).toMatchObject({ done: 2, total: 2, withoutEnergy: 0 });
    expect(sumOf(summary.minutes)).toBe(35);
    expect(
      summary.categories.map(({ categoryId, done, minutes, energy }) => [
        categoryId,
        done,
        sumOf(minutes),
        sumOf(energy),
      ]),
    ).toEqual([
      ['family-friends', 2, 22, 150],
      ['meals', 1, 13, 151],
    ]);
    const [family] = summary.categories;
    expect(family?.plans.map(({ plan, ...share }) => [plan.title, share])).toEqual([
      ['Cook', { minutes: 12, sharedWith: ['meals'] }],
      ['Call', { minutes: 10, sharedWith: [] }],
    ]);
    const cook = summary.plans.find(({ title }) => title === 'Cook');
    expect([sumOf(cook?.minutes ?? []), sumOf(cook?.energy ?? [])]).toEqual([25, 301]);
  });

  it('is not in a category of which nothing was done', () => {
    repository.skip(addShared('Cook', on(4, '18:00', '18:30'), 'meals', 'fun'));
    expect(week()).toMatchObject({ done: 0, total: 1, categories: [], plans: [] });
  });
});
