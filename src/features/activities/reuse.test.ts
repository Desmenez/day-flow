import type { Activity } from '@/db/repositories/activity-repository';

import { suggestCopy, toTemplate, unticked, withDescription } from './reuse';

const activity: Activity = {
  id: 'a',
  title: 'Curry',
  description: '',
  categoryId: 'cooking',
  moreCategories: 'family-friends',
  markdown: '- [x] Rice\n- [ ] Curry\n',
  templateId: null,
  templateRevision: 0,
  latestRevision: null,
  durationMinutes: null,
  icon: null,
  color: null,
  status: 'planned',
  startedAt: null,
  finishedAt: null,
  plannedStart: '2027-01-05T18:00',
  plannedEnd: '2027-01-05T18:45',
  plannedTimeZone: 'Asia/Bangkok',
  reminderMinutes: null,
  isAlarm: false,
  isEvent: false,
  seriesId: null,
  occurrenceDate: null,
  hasRow: true,
  createdAt: new Date(0),
  updatedAt: new Date(0),
};
const now = new Date('2027-01-10T08:00:00+07:00');

it('takes the ticks out of a text the user wrote, and nothing else', () => {
  expect(unticked(activity)).toBe('- [ ] Rice\n- [ ] Curry\n');
});

it('keeps the text of a template exactly, with the ticks it was written with', () => {
  expect(unticked({ ...activity, templateRevision: 3 })).toBe(activity.markdown);
});

it('makes a template that takes as long as the plan', () => {
  expect(toTemplate(activity)).toEqual({
    title: 'Curry',
    description: '',
    categoryId: 'cooking',
    moreCategories: 'family-friends',
    durationMinutes: 45,
    tags: [],
    markdown: '- [ ] Rice\n- [ ] Curry\n',
  });
});

it('makes a template without a duration of something longer than a day', () => {
  const trip = { ...activity, plannedEnd: '2027-01-08T18:00' };
  expect(toTemplate(trip).durationMinutes).toBeNull();
});

it('suggests a copy for tomorrow at the same time, for as long as before', () => {
  expect(suggestCopy(activity, now, 'Asia/Bangkok')).toEqual({
    start: '2027-01-11T18:00',
    end: '2027-01-11T18:45',
    timeZone: 'Asia/Bangkok',
  });
});

it('suggests a time for a copy of something that was never planned', () => {
  const started = { ...activity, plannedStart: null, plannedEnd: null, plannedTimeZone: null };
  const plan = suggestCopy(started, now, 'Asia/Bangkok');
  expect(plan.start > '2027-01-10T08:00').toBe(true);
});

it('puts the description of a template above its text, below the cover', () => {
  const cover = '![](photo:0123456789abcdef)';
  expect(withDescription('', 'Text')).toBe('Text');
  expect(withDescription('Quick', '')).toBe('Quick');
  expect(withDescription('Quick', `${cover}\n\n- [ ] Rice`)).toBe(
    `${cover}\n\nQuick\n\n- [ ] Rice`,
  );
});
