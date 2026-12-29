import type { ActivitySummary } from '@/db/repositories/activity-repository';

import { listBusyTimes } from './busy-times';
import { buildSchedulePrompt } from './schedule-prompt';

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
  expect(prompt).toContain('- [ ] ![a glass of milk](picture) 🥛 Name — amount');
  expect(prompt).toContain('- Pictures: write only words');
  const without = buildSchedulePrompt({ ...options, hasPictures: false });
  expect(without).not.toMatch(/!\[|\(picture\)/);
  expect(without).toContain('reminder: 10\n\nOne or two sentences about it.');
  expect(without).toContain('- [ ] 🥛 Name — amount');
  expect(without).toContain('No pictures, links or HTML.');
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
