import { JSDOM } from 'jsdom';

import type { MiniApp } from '@/features/markdown/mini-app';
import { listMiniApps } from '@/features/markdown/mini-app';
import type { Entries } from '@/features/mini-apps/entries';
import { buildMiniAppPage, readMiniAppMessage } from '@/features/mini-apps/mini-app-page';
import { colors } from '@/theme/colors';

import { getReadyTemplates } from './ready-templates';
import {
  breathing,
  budget,
  cards,
  focus,
  intervals,
  log,
  meals,
  reading,
  servings,
  timers,
  topics,
  water,
} from './tools';

const START = new Date(2026, 11, 29, 9).getTime();
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Uses a tool like a person: finds buttons and fields by what they say. */
async function open({ code }: MiniApp, entries?: Entries, startsAt = START) {
  const page = buildMiniAppPage(code, colors.light, false, entries);
  const frame = /srcdoc="([^"]*)"/.exec(page)?.[1] ?? '';
  const messages: string[] = [];
  const problems: string[] = [];
  let now = startsAt;
  let tick: () => void = () => undefined;
  const { window } = new JSDOM(frame.replace(/&quot;/g, '"').replace(/&amp;/g, '&'), {
    runScripts: 'dangerously',
    beforeParse(view) {
      const RealDate = view.Date;
      class FakeDate extends RealDate {
        constructor(...values: [] | [number | string] | [number, number, number, number]) {
          if (values.length === 0) super(now);
          else super(...(values as [number]));
        }
        static override now() {
          return now;
        }
      }
      Object.assign(view, {
        Date: FakeDate,
        setInterval: (run: () => void) => {
          tick = run;
          return 1;
        },
        ReactNativeWebView: { postMessage: (text: string) => messages.push(text) },
        ResizeObserver: class {
          observe() {}
        },
      });
      view.addEventListener('error', (event) => problems.push(event.message));
    },
  });
  await wait(20);
  const { document } = window;
  const text = () => (document.body.textContent ?? '').replace(/\s+/g, ' ');
  return {
    problems,
    text: () => {
      document.querySelectorAll('script,style').forEach((node) => node.remove());
      return text();
    },
    has: (id: string) => document.getElementById(id)?.textContent,
    click(name: string, at = 0) {
      const found = [...document.querySelectorAll('button')].filter(
        (button) => (button.getAttribute('aria-label') ?? button.textContent) === name,
      )[at];
      if (!found) throw new Error(`No button "${name}"`);
      found.click();
    },
    type(name: string, value: string) {
      const field =
        (document.getElementById(name) as HTMLInputElement | null) ??
        document.querySelector<HTMLInputElement>(`input[aria-label="${name}"]`);
      if (!field) throw new Error(`No field "${name}"`);
      field.value = value;
      field.dispatchEvent(new window.Event('input', { bubbles: true }));
    },
    unnamed: () =>
      [...document.querySelectorAll('button, input')].filter(
        (node) =>
          !node.getAttribute('aria-label') &&
          !(node.closest('label')?.textContent ?? '').trim() &&
          !/[\p{L}\d]/u.test(node.textContent ?? ''),
      ).length,
    /** Time goes by, with the page looking at the clock at the end. */
    pass(seconds: number) {
      now += seconds * 1000;
      tick();
    },
    async kept(): Promise<Entries | undefined> {
      await wait(540);
      const found = messages
        .map(readMiniAppMessage)
        .filter((message) => message && 'entries' in message);
      const last = found.at(-1);
      return last && 'entries' in last ? last.entries : undefined;
    },
  };
}

const all = (['en', 'th'] as const).flatMap((language) =>
  getReadyTemplates(language).flatMap(({ input }) =>
    listMiniApps(input.markdown).map((miniApp) => [`${language} ${input.title}`, miniApp] as const),
  ),
);

it.each(all)(
  '%s: starts without a problem, and every button and field has a name',
  async (_n, tool) => {
    const page = await open(tool);
    expect(page.problems).toEqual([]);
    expect(page.unnamed()).toBe(0);
    expect(page.text()).not.toMatch(/undefined|NaN|\{[a-z]+\}/);
  },
);

it('calculates servings and keeps them', async () => {
  const tool = servings('en', 'Servings', 2, [
    ['Chicken', 400, 'g'],
    ['Lemon', 0.5, ''],
    ['Oil', 1, 'tbsp'],
  ]);
  const page = await open(tool);
  page.click('More servings');
  expect(page.has('count')).toBe('3 servings');
  expect(page.has('list')).toBe('Chicken600 gLemon¾Oil1½ tbsp');
  const again = await open(tool, await page.kept());
  expect(again.has('count')).toBe('3 servings');
  again.click('Fewer servings');
  again.click('Fewer servings');
  expect(again.has('count')).toBe('1 serving');
  expect(again.has('list')).toBe('Chicken200 gLemon¼Oil½ tbsp');
});

it('runs several timers, also while the page is closed', async () => {
  const tool = timers('en', 'Timers', [
    ['Kitchen', 20],
    ['Bathroom', 15],
  ]);
  const page = await open(tool);
  page.click('Start: Kitchen');
  page.pass(60);
  expect(page.has('list')).toBe('Kitchen19:00PauseBathroom15:00Start');
  page.click('Pause: Kitchen');
  page.pass(60);
  expect(page.has('list')).toContain('Kitchen19:00Start');
  page.click('Start: Kitchen');
  const later = await open(tool, await page.kept(), START + 120_000 + 19 * 60_000);
  expect(later.has('list')).toContain('KitchenDone!Reset');
  later.click('Reset: Kitchen');
  expect(later.has('list')).toContain('Kitchen20:00Start');
  const tomorrow = await open(tool, await page.kept(), START + 86_400_000);
  expect(tomorrow.has('list')).toBe('Kitchen20:00StartBathroom15:00Start');
});

it('goes through work and rest, and can catch up', async () => {
  const tool = intervals(
    'en',
    'Workout',
    [
      ['Squats', 40],
      ['Rest', 20, 'rest'],
    ],
    { rounds: 2, canChange: true },
  );
  const page = await open(tool);
  expect(page.has('where')).toBe('Round 1 of 2');
  page.click('Start');
  page.pass(45);
  expect([page.has('name'), page.has('time'), page.has('then')]).toEqual([
    'Rest',
    '0:15',
    'Then: Squats',
  ]);
  page.click('Pause');
  page.pass(500);
  expect(page.has('time')).toBe('0:15');
  page.click('Next');
  expect([page.has('where'), page.has('name'), page.has('time')]).toEqual([
    'Round 2 of 2',
    'Squats',
    '0:40',
  ]);
  page.click('Continue');
  page.pass(41);
  // No rest after the last round.
  expect(page.has('name')).toBe('Well done!');
  page.click('Start again');
  page.click('Work: Longer');
  expect(page.has('time')).toBe('0:45');
  expect(page.has('set')).toContain('1:50 in all');
  page.click('Start');
  page.pass(500);
  expect(page.has('name')).toBe('Well done!');
  expect((await open(tool, await page.kept())).has('time')).toBe('0:45');
});

it('turns cards, keeps new words, and starts again on the next day', async () => {
  const tool = cards('en', 'Cards', [
    ['brief', 'short'],
    ['reliable', 'to be trusted'],
  ]);
  const page = await open(tool);
  expect(page.has('back')).toBe('');
  page.click('Show the answer');
  expect(page.has('back')).toBe('short');
  page.click('Again');
  expect([page.has('front'), page.has('left')]).toEqual(['reliable', '2 left']);
  page.click('Show the answer');
  page.click('I know it');
  page.type('New word', 'curious');
  page.type('Meaning', 'wanting to know');
  page.click('Add');
  expect(page.has('left')).toBe('2 left');
  const kept = await page.kept();
  expect((await open(tool, kept)).has('left')).toBe('2 left');
  const tomorrow = await open(tool, kept, START + 86_400_000);
  expect(tomorrow.has('left')).toBe('3 left');
  tomorrow.click('Remove: brief');
  expect(tomorrow.has('left')).toBe('2 left');
  expect(tomorrow.has('front')).toBe('reliable');
});

it('counts focus times for one day', async () => {
  const tool = focus('en', 'Focus', 4);
  const page = await open(tool);
  page.click('15 min');
  page.click('Start');
  page.pass(15 * 60);
  expect([page.has('mode'), page.has('time'), page.has('count')]).toEqual([
    'Break',
    '5:00',
    'Today: 1 of 4',
  ]);
  page.click('Start');
  page.pass(300);
  expect([page.has('mode'), page.has('time')]).toEqual(['Focus', '15:00']);
  const tomorrow = await open(tool, await page.kept(), START + 86_400_000);
  expect([tomorrow.has('count'), tomorrow.has('time')]).toEqual(['Today: 0 of 4', '15:00']);
});

it('leads the breath', async () => {
  const page = await open(
    breathing('en', 'Breathe', [
      {
        name: 'Calm',
        steps: [
          ['In', 4, 'large'],
          ['Out', 6, 'small'],
        ],
      },
      { name: 'Square', steps: [['Hold', 4, 'large']] },
    ]),
  );
  page.click('Start');
  page.pass(1);
  expect([page.has('text'), page.has('time')]).toEqual(['In', '3']);
  page.pass(3);
  expect([page.has('text'), page.has('time')]).toEqual(['Out', '6']);
  page.pass(6);
  expect(page.has('count')).toBe('Breaths: 1');
  // The page was away for long.
  page.pass(60);
  expect(page.has('text')).toBe('Sit comfortably');
});

it('counts glasses for each day', async () => {
  const tool = water('en', 'Water', 2, 250);
  const page = await open(tool);
  page.click('One glass');
  page.click('One glass');
  expect([page.has('count'), page.has('ml')]).toEqual(['2 of 2 glasses', '500 ml · Goal reached!']);
  page.click('Take one back');
  page.click('Goal for a day: More');
  expect(page.has('count')).toBe('1 of 3 glasses');
  const tomorrow = await open(tool, await page.kept(), START + 86_400_000);
  expect(tomorrow.has('count')).toBe('0 of 3 glasses');
});

it('says when a book will be finished', async () => {
  const tool = reading('en', 'Book', 15);
  const page = await open(tool);
  page.type('pages', '300');
  page.type('page', '150');
  expect([page.has('share'), page.has('text')]).toEqual(['50%', '150 pages left']);
  expect(page.has('more')).toMatch(/^Finished around 8 Jan · Today: 150 pages$/);
  const tomorrow = await open(tool, await page.kept(), START + 86_400_000);
  tomorrow.type('page', '300');
  expect([tomorrow.has('text'), tomorrow.has('more')]).toEqual([
    'You finished the book!',
    'Today: 150 pages',
  ]);
});

it('keeps one number a day', async () => {
  const tool = log('en', 'Sleep', 'hours');
  const page = await open(tool);
  page.type('Today (hours)', '7.5');
  page.click('Save today');
  const tomorrow = await open(tool, await page.kept(), START + 86_400_000);
  tomorrow.type('Today (hours)', '8');
  tomorrow.click('Save today');
  expect(tomorrow.has('facts')).toBe('Latest8 hoursSince the start+0.5 hours');
  tomorrow.click('Remove: 29 Dec');
  expect(tomorrow.has('facts')).toBe('Latest8 hoursSince the start0 hours');
});

it('adds up costs', async () => {
  const tool = budget('en', 'Budget', 1000, [['Rice', 180]]);
  const page = await open(tool);
  page.type('What', 'Fish');
  page.click('Add');
  page.type('Amount: Fish', '900');
  expect([page.has('left'), page.has('sum')]).toEqual(['80 too much', 'Planned: 1,080']);
  const again = await open(tool, await page.kept());
  again.click('Remove: Rice');
  expect(again.has('left')).toBe('100 left');
  again.type('limit', '2000');
  expect(again.has('left')).toBe('1,100 left');
});

it('plans meals for each day', async () => {
  const tool = meals('en', 'Meals');
  const page = await open(tool);
  // 29 December 2026 is a Tuesday.
  expect(page.has('fields')).toContain('Tuesday');
  page.type('lunch', 'Rice');
  page.click('Friday');
  page.type('dinner', 'Soup');
  expect(page.has('count')).toBe('2 of 21 meals planned');
  const again = await open(tool, await page.kept());
  again.click('Start a new week');
  expect(again.has('count')).toBe('2 of 21 meals planned');
  again.click('Tap again to clear all');
  expect(again.has('count')).toBe('0 of 21 meals planned');
});

it('names the topic to study first', async () => {
  const tool = topics('en', 'Topics', ['Algebra', 'Geometry']);
  const page = await open(tool);
  page.click('Algebra: 5 of 5');
  expect([page.has('ready'), page.has('next')]).toEqual(['Ready: 50%', 'Study first: Geometry']);
  page.type('New topic', 'Statistics');
  page.click('Add');
  page.click('Remove: Geometry');
  const again = await open(tool, await page.kept());
  expect(again.has('next')).toBe('Study first: Statistics');
});
