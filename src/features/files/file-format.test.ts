import type { Template } from '@/db/repositories/template-repository';
import { parseMarkdown } from '@/features/markdown/parse-markdown';
import { getReadyTemplates } from '@/features/templates/ready/ready-templates';

import { splitBlock } from './details-block';
import {
  contentKey,
  readDocument,
  writeActivity,
  writeTemplate,
  type ImportedActivity,
  type ImportedTemplate,
} from './file-format';

const ID = '6f0c1d2e-0000-4000-8000-00000000abcd';
const IDS = [
  ...['cooking', 'meals', 'exercise', 'work', 'study', 'reading', 'health', 'personal'],
  ...['family-friends', 'fun', 'household', 'other'],
];
const findCategoryId = (name: string) =>
  name === 'ทำอาหาร' ? 'cooking' : IDS.find((id) => id === name.toLowerCase());

const template = {
  id: ID,
  title: 'ผัดกะเพราไก่',
  description: 'Quick dinner: "hot"',
  categoryId: 'cooking',
  moreCategories: '',
  durationMinutes: 30,
  tags: ['dinner', 'ไทย'],
  markdown: '## Ingredients\n- [ ] ข้าว\n- [x] Water  \n\n\n* * *\n<b>raw</b>\n',
} satisfies Partial<Template>;

const read = (text: string, fileName?: string) => readDocument(text, { fileName, findCategoryId });
const readTemplate = (text: string, fileName?: string) => read(text, fileName) as ImportedTemplate;
const readActivity = (text: string) => read(text) as ImportedActivity;

describe('a template as a file', () => {
  it('has readable details above the text', () => {
    expect(writeTemplate(template)).toBe(`---
title: ผัดกะเพราไก่
description: 'Quick dinner: "hot"'
category: cooking
duration: 30
tags:
  - dinner
  - ไทย
dayflow:
  format: 1
  type: template
  id: ${ID}
  header: added
---

${template.markdown}`);
  });

  it('comes back exactly the same', () => {
    const { id, ...input } = template;
    expect(read(writeTemplate(template))).toEqual({ kind: 'template', id, input, notes: [] });
  });

  it.each([
    ['nothing filled in', { description: '', durationMinutes: null, tags: [], markdown: '' }],
    ['a title that looks like a number', { title: '007' }],
    ['a title that looks like YAML', { title: '- [ ] "a": #b' }],
    ['a long title', { title: 'word '.repeat(60).trim() }],
    ['a description with several lines', { description: 'one\n\n  two: 2\n# three' }],
    ['text that begins with empty lines', { markdown: '\n\n\nText' }],
    ['text that begins with a line', { markdown: '---\nText\n' }],
    ['Windows line breaks', { markdown: '# Hi\r\n\r\n- [ ] a\r\n' }],
  ])('comes back with %s', (_name, changes) => {
    const { id: _id, ...input } = { ...template, ...changes };
    expect(readTemplate(writeTemplate({ ...template, ...changes })).input).toEqual(input);
  });

  it.each(getReadyTemplates('th').map(({ input }) => [input.title, input] as const))(
    'comes back from the sample %s',
    (_title, sample) => {
      const back = readTemplate(writeTemplate({ ...sample, id: ID }));
      expect(back.input).toMatchObject({ ...sample, markdown: expect.any(String) });
      expect(splitBlock(back.input.markdown).rest).toBe(splitBlock(sample.markdown).rest);
      expect(contentKey(back.input)).toBe(contentKey(sample));
    },
  );

  it('updates details that are already there and keeps the other fields and comments', () => {
    const markdown = '---\n# mine\ntitle: Old\nserves: 2 # people\ntags: [a]\n---\n# Text\n';
    const file = writeTemplate({ ...template, description: '', tags: [], markdown });
    expect(file).toContain('# mine\ntitle: ผัดกะเพราไก่\nserves: 2 # people\n');
    expect(file).not.toContain('tags');
    const { input } = readTemplate(file);
    expect(input.markdown).toMatch(/serves: 2 # people[\s\S]*---\n# Text\n$/);
    expect(input.markdown).not.toContain('dayflow');
  });

  it('does not touch details that already say the same', () => {
    const markdown = '---\ntitle: "ผัดกะเพราไก่"\nduration: 30 minutes\n---\nText';
    expect(writeTemplate({ ...template, markdown })).toContain(
      'title: "ผัดกะเพราไก่"\nduration: 30 minutes\n',
    );
  });

  it('keeps details that cannot be read as a comment', () => {
    const markdown = '---\ntitle: [x\nnote: a: b\n---\nText';
    const file = writeTemplate({ ...template, markdown });
    expect(file).toContain('\n# title: [x\n# note: a: b\n---\nText');
    expect(readTemplate(file).input.title).toBe(template.title);
  });
});

describe('a file from somewhere else', () => {
  it('keeps the text exactly, with its own details', () => {
    const text = '---\ntitle: Tea\ncategory: ทำอาหาร\ntags: "#hot, a"\nserves: 2\n---\n\n# Tea\n';
    expect(read(text)).toEqual({
      kind: 'template',
      input: {
        title: 'Tea',
        description: '',
        categoryId: 'cooking',
        moreCategories: '',
        durationMinutes: null,
        tags: ['hot', 'a'],
        markdown: text,
      },
      notes: [],
    });
  });

  it('finds a title in the heading, and then in the name of the file', () => {
    expect(readTemplate('Hi\n\n# **ไก่** ย่าง', 'a.md').input.title).toBe('ไก่ ย่าง');
    expect(readTemplate('Hi', 'ไก่ v1.2.md').input.title).toBe('ไก่ v1.2');
    expect(readTemplate('Hi').input.title).toBe('');
  });

  it('says what was not clear', () => {
    const { input, notes } = readTemplate('---\ncategory: space\nduration: a while\n---\n# A');
    expect(input).toMatchObject({ categoryId: 'other', durationMinutes: null });
    expect(notes).toEqual([{ kind: 'category', name: 'space' }, { kind: 'duration' }]);
  });

  it('keeps everything when the details are broken', () => {
    const text = '---\ntitle: [x\n---\n# Hi';
    const { input, notes } = readTemplate(text);
    expect(input).toMatchObject({ title: 'Hi', markdown: text });
    expect(notes).toEqual([{ kind: 'details' }]);
  });

  it('refuses a file of a newer version, and ignores a wrong ID', () => {
    expect(read('---\ndayflow:\n  format: 2\n---\nHi')).toEqual({ kind: 'newer' });
    expect(read('---\ndayflow:\n  format: 1\n  id: ../x\n---\nHi')).not.toHaveProperty('id');
  });

  it('leaves alone a field of the user that is also called dayflow', () => {
    const text = '---\ndayflow: great\n---\nHi';
    expect(readTemplate(text).input.markdown).toBe(text);
  });
});

describe('splitBlock', () => {
  it.each([
    '---\ntitle: a\n---\nText',
    '---\r\ntitle: a\r\n---\r\nText',
    '---  \ntitle: a\n---\t\nText',
    '---\n---\nText',
    '---\n\n---\nText',
    '---\ntitle: a\n---',
    '---\ntitle: a\nText',
    ' ---\ntitle: a\n---\nText',
    '----\ntitle: a\n----\nText',
    '---\ntitle: a\n----\nText\n---\n',
    '---\ntitle: a\n --- \nText',
    'Text\n---\ntitle: a\n---',
  ])('agrees with the Markdown parser about %j', (text) => {
    const isBlock = parseMarkdown(text).children[0]?.type === 'yaml';
    const { yaml } = splitBlock(text);
    expect(yaml !== undefined).toBe(isBlock);
    if (isBlock) {
      expect((parseMarkdown(text).children[0] as { value: string }).value).toBe(yaml);
    }
  });
});

const activity = {
  title: 'ผัดกะเพรา',
  description: '',
  categoryId: 'cooking',
  moreCategories: '',
  durationMinutes: 30,
  markdown: '# Go\n\n1. [ ] one\n   - [X] two\n- [ ] [link](https://a.b)\n',
  status: 'in_progress' as const,
  plannedStart: '2026-12-30T23:30',
  plannedEnd: '2026-12-31T00:30',
  plannedTimeZone: 'Asia/Bangkok',
  reminderMinutes: 10,
  isAlarm: false,
  isEvent: false,
};
const weekly = {
  pattern: { unit: 'week' as const, interval: 2, weekdays: [1 as const, 3 as const] },
  endDate: '2027-03-31',
};

describe('an activity as a file', () => {
  it('has its plan at the top and its ticks in the text', () => {
    expect(writeActivity(activity, [true, false, true], weekly)).toBe(`---
title: ผัดกะเพรา
category: cooking
duration: 30
dayflow:
  format: 1
  type: activity
  status: in progress
  start: 2026-12-30T23:30
  end: 2026-12-31T00:30
  timezone: Asia/Bangkok
  reminder: 10
  repeat: FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE
  repeat-until: 2027-03-31
  header: added
---

# Go

1. [x] one
   - [ ] two
- [x] [link](https://a.b)
`);
  });

  it('comes back with its ticks, time, reminder and repeat', () => {
    expect(readActivity(writeActivity(activity, [true, false, true], weekly))).toEqual({
      kind: 'activity',
      content: {
        title: 'ผัดกะเพรา',
        categoryId: 'cooking',
        moreCategories: '',
        markdown: '# Go\n\n1. [x] one\n   - [ ] two\n- [x] [link](https://a.b)\n',
      },
      plan: { start: '2026-12-30T23:30', end: '2026-12-31T00:30', timeZone: 'Asia/Bangkok' },
      reminder: 10,
      repeat: weekly,
      notes: [],
    });
  });

  it('comes back without a reminder, a repeat or a time', () => {
    const quiet = { ...activity, reminderMinutes: null };
    expect(readActivity(writeActivity(quiet, [], null))).toMatchObject({
      reminder: null,
      repeat: null,
    });
    const unplanned = { ...quiet, plannedStart: null, plannedEnd: null, plannedTimeZone: null };
    expect(readActivity(writeActivity(unplanned, [], null))).toMatchObject({
      plan: null,
      notes: [],
    });
  });

  it('keeps an alarm, and says nothing about a notification', () => {
    const read = (one: typeof activity) => readActivity(writeActivity(one, [], null)).isAlarm;
    expect(writeActivity({ ...activity, isAlarm: true }, [], null)).toContain('  alarm: true\n');
    expect(read({ ...activity, isAlarm: true })).toBe(true);
    expect(writeActivity(activity, [], null)).not.toContain('alarm');
    expect(read(activity)).toBeUndefined();
  });

  it('says whether it is an event only if that is not expected', () => {
    const trip = { ...activity, plannedEnd: '2027-01-02T18:00' };
    const read = (one: typeof activity) => readActivity(writeActivity(one, [], null)).isEvent;
    expect(writeActivity({ ...activity, isEvent: true }, [], null)).toContain('  event: true\n');
    expect(read({ ...activity, isEvent: true })).toBe(true);
    expect(read(activity)).toBeUndefined();
    expect(read({ ...trip, isEvent: true })).toBeUndefined();
    expect(read(trip)).toBe(false);
  });

  it('can last several days, but not repeat then', () => {
    const trip = { ...activity, isEvent: true, plannedEnd: '2027-01-02T18:00' };
    const plan = { start: '2026-12-30T23:30', end: '2027-01-02T18:00', timeZone: 'Asia/Bangkok' };
    expect(readActivity(writeActivity(trip, [], null))).toMatchObject({ plan, notes: [] });
    expect(readActivity(writeActivity(trip, [], weekly))).toMatchObject({
      plan,
      repeat: null,
      notes: [{ kind: 'repeat' }],
    });
  });

  it('keeps the original [X] when nothing changed', () => {
    expect(writeActivity(activity, [false, true, false], null)).toContain('- [X] two');
  });

  it('moves the description into the text and drops the details of the template', () => {
    const markdown = '---\ntitle: Old\ntags: [a]\n---\n# Go\n';
    const file = writeActivity({ ...activity, description: 'Quick', markdown }, [], null);
    expect(readActivity(file).content.markdown).toBe('Quick\n\n# Go\n');
    const own = writeActivity(
      { ...activity, description: 'Quick', markdown: '---\nserves: 2\n---\n# Go\n' },
      [],
      null,
    );
    expect(readActivity(own).content.markdown).toMatch(/serves: 2\n[\s\S]*---\n\nQuick\n\n# Go\n$/);
  });

  it.each([
    ['start: 2026-12-30T23:30', 'start: 2026-02-30T10:00', 'time'],
    ['end: 2026-12-31T00:30', 'end: 2026-12-30T10:00', 'time'],
    ['end: 2026-12-31T00:30', 'end: 2026-12-29T00:30', 'time'],
    ['timezone: Asia/Bangkok', 'timezone: Mars/Base', 'time'],
    ['BYDAY=MO,WE', 'BYDAY=1MO', 'repeat'],
    ['repeat-until: 2027-03-31', 'repeat-until: soon', 'repeat'],
  ])('says so when "%s" becomes "%s"', (from, to, kind) => {
    const file = writeActivity(activity, [], weekly).replace(from, to);
    const back = readActivity(file);
    expect(back.notes).toEqual([{ kind }]);
    expect(back.repeat).toBeNull();
    expect(back.plan === null).toBe(kind === 'time');
  });
});

describe('contentKey', () => {
  const { id: _id, ...input } = template;
  it('ignores how the file was written', () => {
    const same = { ...input, tags: ['Dinner', 'ไทย'], markdown: `${input.markdown}\n` };
    expect(contentKey(same)).toBe(contentKey(input));
    const windows = { ...input, markdown: input.markdown.replace(/\n/g, '\r\n') };
    expect(contentKey(windows)).toBe(contentKey(input));
  });

  it('sees any change in the content', () => {
    for (const change of [
      { title: 'x' },
      { durationMinutes: 31 },
      { tags: ['dinner'] },
      { markdown: input.markdown.replace('ข้าว', 'ไข่') },
      { markdown: `---\nserves: 2\n---\n${input.markdown}` },
    ]) {
      expect(contentKey({ ...input, ...change })).not.toBe(contentKey(input));
    }
  });
});

describe('fields the user wrote', () => {
  const template = {
    id: '6f0c1d2e-0000-4000-8000-00000000abcd',
    title: 'New',
    description: '',
    categoryId: 'cooking',
    moreCategories: '',
    durationMinutes: null,
    tags: [],
  };
  const write = (yaml: string) =>
    writeTemplate({ ...template, markdown: `---\n${yaml}\n---\nText` });

  it('keep their comments when the value changes', () => {
    expect(write('title: Old # my note')).toContain('title: New # my note');
  });

  it('never stop the export when one refers to another', () => {
    const text = write('title: &t Old\nother: *t');
    expect(text).toContain('# title: &t Old\n# other: *t');
    expect(readDocument(text, { findCategoryId })).toMatchObject({ input: { title: 'New' } });
  });

  it('are not lost when they have the name of ours', () => {
    expect(write('dayflow: great')).toContain('{"dayflow":"great"}');
  });
});

describe('several categories', () => {
  const several = { ...template, moreCategories: 'family-friends,fun' };
  it('are on one line and come back', () => {
    const file = writeTemplate(several);
    expect(file).toContain('\ncategory: cooking, family-friends, fun\n');
    expect(readTemplate(file)).toMatchObject({
      input: { categoryId: 'cooking', moreCategories: 'family-friends,fun' },
      notes: [],
    });
  });
  it('can be a list, and one that is unknown is only noted', () => {
    const { input, notes } = readTemplate('---\ntitle: a\ncategory: [Fun, Sport]\n---\n');
    expect(input).toMatchObject({ categoryId: 'fun', moreCategories: '' });
    expect(notes).toEqual([{ kind: 'category', name: 'Sport' }]);
  });
});
