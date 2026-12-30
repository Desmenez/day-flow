import type { ActivitySummary } from '@/db/repositories/activity-repository';

import { readOnlinePart } from '@/features/markdown/online-part';
import { buildMiniAppPage } from '@/features/mini-apps/mini-app-page';
import { colors } from '@/theme/colors';

import { listBusyTimes } from './busy-times';
import { buildSchedulePrompt } from './schedule-prompt';
import { describeChosen, type When } from './when';

const now = new Date('2026-12-29T03:32:00Z');
const options = {
  request: 'พรุ่งนี้หกโมงเย็นทำกับข้าว',
  now,
  timeZone: 'Asia/Bangkok',
  language: 'en' as const,
  categoryIds: ['cooking', 'other'],
  busyTimes: [],
  templates: [],
  hasPictures: true,
  hasMiniApps: true,
  hasOnline: true,
};

const planned = (start: string, end: string, status = 'planned', timeZone = 'Asia/Bangkok') =>
  ({
    title: 'Secret meeting',
    status,
    plannedStart: start,
    plannedEnd: end,
    plannedTimeZone: timeZone,
  }) as ActivitySummary;

it('says when it is and names the next days', () => {
  const prompt = buildSchedulePrompt(options);
  expect(prompt).toContain('It is now 2026-12-29 Tue, 10:32, in the time zone Asia/Bangkok.');
  expect(prompt).toContain(
    '- 2026-12-29 Tue (today)\n- 2026-12-30 Wed (tomorrow)\n- 2026-12-31 Thu',
  );
  expect(prompt).toContain('- 2027-01-11 Mon\n');
  expect(prompt).not.toContain('2027-01-12');
  // At the end of December, most dates are in the next year.
  expect(prompt).not.toMatch(/the year 2026/);
});

it('says when only if the user chose that', () => {
  const lineOf = (when?: When) =>
    /^When: .*$/m.exec(buildSchedulePrompt({ ...options, when }))?.[0];
  expect(lineOf()).toBeUndefined();
  expect(lineOf('today')).toBe('When: today, 2026-12-29 Tue.');
  expect(lineOf('week')).toBe('When: in the next 7 days, until 2027-01-04 Mon.');
  expect(lineOf({ date: '2027-01-02' })).toBe('When: 2027-01-02 Sat.');
  expect(lineOf({ date: '2027-01-02', time: '14:00' })).toBe('When: 2027-01-02 Sat, 14:00.');
  expect(lineOf({ date: '2027-01-02', time: '14:00', end: '16:00' })).toBe(
    'When: 2027-01-02 Sat, 14:00 to 16:00.',
  );
  const trip = { date: '2027-01-02', time: '09:00', end: '18:00', endDate: '2027-01-04' };
  expect(lineOf(trip)).toBe('When: 2027-01-02 Sat, 09:00 to 2027-01-04 Mon, 18:00.');
  expect(describeChosen(trip, (date) => date)).toBe('2027-01-02, 09:00 – 2027-01-04, 18:00');
});

it('has nothing about busy times or templates unless they are shared', () => {
  const prompt = buildSchedulePrompt(options);
  expect(prompt).not.toMatch(/busy|saved template|template:/);
  const shared = buildSchedulePrompt({
    ...options,
    busyTimes: [
      { start: '2026-12-30T18:00', end: '2026-12-30T19:00' },
      { start: '2026-12-31T23:00', end: '2027-01-01T01:00' },
    ],
    templates: ['Green\n## curry'],
  });
  expect(shared).toContain(
    '- 2026-12-30 Wed 18:00 to 19:00\n- 2026-12-31 Thu 23:00 to 2027-01-01 Fri 01:00',
  );
  expect(shared).toContain('- Green ## curry\n');
  expect(shared).toContain('add a line "template: "');
});

it('asks for pictures only if the user wants them', () => {
  const prompt = buildSchedulePrompt(options);
  expect(prompt).toContain('- [ ] ![a glass of milk](picture) 🥛 Milk — 200 ml');
  expect(prompt).toContain('- Pictures: Always include pictures for food recipes');
  // The rule before it says to leave parts out, so it has to name this exception.
  expect(prompt).toContain('every food recipe has pictures');
  const without = buildSchedulePrompt({ ...options, hasPictures: false, hasMiniApps: false });
  expect(without).not.toMatch(/!\[|\(picture\)/);
  expect(without).toContain('reminder: 10\n\nOne or two sentences about it.');
  expect(without).toContain('- [ ] 🥛 Name — amount');
  expect(without).toContain('No pictures, links or HTML.');
  expect(without).not.toContain('- Pictures:');
  expect(without).not.toContain('has pictures');
});

it.each([
  ['พรุ่งนี้', 'en', 'Thai'],
  ['Run tomorrow', 'th', 'English'],
  ['', 'th', 'Thai'],
  ['', 'en', 'English'],
] as const)('asks for the language of "%s" in an app in "%s"', (request, language, expected) => {
  const prompt = buildSchedulePrompt({ ...options, request, language });
  expect(prompt).toContain(`Write titles, headings, tables and all text in ${expected}.`);
  if (!request) expect(prompt).toContain('[write what you want to plan here]');
});

it('lists busy times without what they are for', () => {
  const times = listBusyTimes(
    [
      planned('2026-12-30T18:00', '2026-12-30T19:00'),
      planned('2026-12-30T18:00', '2026-12-30T19:00'),
      planned('2026-12-29T10:00', '2026-12-29T11:00', 'in_progress'),
      planned('2026-12-29T08:00', '2026-12-29T09:00'),
      planned('2026-12-30T08:00', '2026-12-30T09:00', 'skipped'),
      planned('2027-01-11T08:00', '2027-01-11T09:00', 'planned', 'Asia/Tokyo'),
      planned('2027-01-12T08:00', '2027-01-12T09:00'),
    ],
    now,
    'Asia/Bangkok',
  );
  expect(times).toEqual([
    { start: '2026-12-29T10:00', end: '2026-12-29T11:00' },
    { start: '2026-12-30T18:00', end: '2026-12-30T19:00' },
    { start: '2027-01-11T06:00', end: '2027-01-11T07:00' },
  ]);
});

it('asks for mini apps only if they are wanted, with colours that exist', () => {
  const prompt = buildSchedulePrompt(options);
  expect(prompt).toContain('write the line "mini app: "');
  expect(prompt).toContain('then the line "end of mini app"');
  const page = buildMiniAppPage('', colors.light, false);
  const names = prompt.match(/(?<=var\()--[a-z-]+/g) ?? [];
  expect(names.length).toBeGreaterThan(5);
  names.forEach((name) => expect(page).toContain(`${name}:#`));
  expect(buildSchedulePrompt({ ...options, hasMiniApps: false })).not.toMatch(/mini app/i);
});

it('asks for online parts only if they are wanted, in lines that can be read', () => {
  const examples = buildSchedulePrompt(options).match(/(?<=")🌐[^"]+/gu) ?? [];
  expect(examples.map((line) => readOnlinePart(line)?.kind)).toEqual([
    'weather',
    'map',
    'photos',
    'currency',
  ]);
  expect(buildSchedulePrompt({ ...options, hasOnline: false })).not.toContain('🌐');
});

it('always asks for the calories of food, with pictures or without', () => {
  for (const hasPictures of [true, false]) {
    const prompt = buildSchedulePrompt({ ...options, hasPictures });
    expect(prompt).toContain('everything to eat or drink has nutrition');
    expect(prompt).toContain('- Nutrition: always for a recipe, a meal, a snack or a drink');
    expect(prompt.includes('every food recipe has pictures')).toBe(hasPictures);
  }
});

it('has the optional parts after the rule about them, and not in the format', () => {
  const prompt = buildSchedulePrompt(options);
  const [before = '', after = ''] = prompt.split('\nOptional parts:\n');
  expect(before).not.toMatch(/\(picture\)|🌐|<!DOCTYPE|mini app:|Nutrition|Tips/);
  expect(after.startsWith('- Most activities need none of these parts.')).toBe(true);
  expect(after.match(/^- (Nutrition|Tips|Pictures|Live data|Mini app):/gm)).toHaveLength(5);
});
