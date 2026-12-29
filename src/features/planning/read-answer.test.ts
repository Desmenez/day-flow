import { MAX_ACTIVITIES, MAX_ANSWER_LENGTH, readAnswer, type Answer } from './read-answer';
import { buildSchedulePrompt } from './schedule-prompt';

const run = `## Run
date: 2026-12-30 Wed
start: 06:30
end: 07:15
category: exercise
- [ ] Warm up
- [ ] Run 5 km`;
const clean = `## Clean the house
date: 2027-01-02 Sat
start: 10:00
end: 11:00
repeat: weekly sat`;
const body = `dayflow: schedule 1
timezone: Asia/Bangkok

${run}

${clean}

end of schedule`;
const fenced = `\`\`\`\n${body}\n\`\`\``;

const read = (text: string) => {
  const answer = readAnswer(text);
  if (answer.problem) throw new Error(answer.problem);
  return answer;
};
const titles = (answer: Answer) =>
  answer.problem ? answer.problem : answer.activities.map(({ title }) => title);
const prompt = buildSchedulePrompt({
  request: 'Run tomorrow',
  now: new Date('2026-12-29T03:32:00Z'),
  timeZone: 'Asia/Bangkok',
  language: 'en',
  categoryIds: ['exercise', 'other'],
  busyTimes: [],
  templates: ['Curry'],
  hasPictures: true,
  hasMiniApps: true,
  hasOnline: true,
});

it('reads each activity with its fields and text', () => {
  expect(read(fenced)).toEqual({
    timeZone: 'Asia/Bangkok',
    isCutOff: false,
    leftOut: 0,
    activities: [
      {
        title: 'Run',
        fields: { date: '2026-12-30 Wed', start: '06:30', end: '07:15', category: 'exercise' },
        text: '- [ ] Warm up\n- [ ] Run 5 km',
      },
      {
        title: 'Clean the house',
        fields: { date: '2027-01-02 Sat', start: '10:00', end: '11:00', repeat: 'weekly sat' },
        text: '',
      },
    ],
  });
});

it.each([
  ['no code block', body],
  ['text around it', `Sure! Here is your week:\n\n${fenced}\n\n## Tips\nDrink water.`],
  ['a named code block', fenced.replace('```', '```markdown')],
  ['Windows lines', fenced.replace(/\n/g, '\r\n')],
  ['invisible characters', fenced.replace(/ /g, '\u00A0').replace('dayflow', '\u200Bdayflow')],
  ['no last line, but a whole code block', `${fenced.replace('\n\nend of schedule', '')}\n\nBye!`],
  ['no first line', fenced.replace('dayflow: schedule 1\n', '')],
  ['lines between activities', fenced.replace('\n\n## Clean', '\n\n---\n\n## Clean')],
])('gives the same with %s', (_name, text) => {
  expect(read(text)).toEqual(read(fenced));
});

it('finds titles that lost their mark when the answer was copied', () => {
  expect(read(body.replace(/## /g, ' '))).toEqual(read(body));
  expect(titles(read(body.replace(/## (.*)\n/g, '**$1**\n\n')))).toEqual([
    'Run',
    'Clean the house',
  ]);
  // Without the first line, it could be any text.
  const plain = body.replace(/## /g, '').replace('dayflow: schedule 1\n', '');
  expect(readAnswer(plain)).toEqual({ problem: 'nothing' });
});

it('takes no text for a title while the titles have their marks', () => {
  const note = 'My flight\ndate: 2026-12-31\nstart: 09:00';
  const answer = read(body.replace('- [ ] Warm up', `- [ ] Warm up\n\n${note}`));
  expect(titles(answer)).toEqual(['Run', 'Clean the house']);
  expect(answer.activities[0]?.text).toContain(note);
});

it('takes no code of a mini app for a title', () => {
  const page =
    '<!DOCTYPE html>\n<script>\nconst day = {\ndate: "2026-12-30",\nstart: "09:00",\n};\n</script>\n</html>';
  const text = body
    .replace(/## /g, '')
    .replace('- [ ] Run 5 km', `- [ ] Run 5 km\n\nmini app: Timer\n${page}\nend of mini app`);
  const answer = read(text);
  expect(titles(answer)).toEqual(['Run', 'Clean the house']);
  expect(answer.activities[0]?.miniApps?.[0]?.code).toBe(page);
});

it('understands fields in bold or as a list', () => {
  const answer = read(`dayflow: schedule 1
## **Run**
- **Date:** 2026-12-30 Wed
- **start**: \`06:30\`

- end: 07:15

Note: bring water
start: slowly
end of schedule`);
  expect(answer.activities).toEqual([
    {
      title: 'Run',
      fields: { date: '2026-12-30 Wed', start: '06:30', end: '07:15' },
      text: 'Note: bring water\nstart: slowly',
    },
  ]);
});

it('keeps smaller headings in the text, and shows an activity without fields', () => {
  const answer = read(
    body.replace('- [ ] Warm up', '### Before\n- [ ] Warm up\n\n## Swim\nSlowly'),
  );
  expect(titles(answer)).toEqual(['Run', 'Swim', 'Clean the house']);
  expect(answer.activities[0]?.text).toBe('### Before\n- [ ] Warm up');
});

it('keeps a part whose first line looks like a detail', () => {
  const part = '### Exercises\n- Repeat: 3 times\n- [ ] 🏋️ Squats — 10';
  const answer = read(body.replace('- [ ] Warm up', part));
  expect(titles(answer)).toEqual(['Run', 'Clean the house']);
  expect(answer.activities[0]?.text).toBe(`${part}\n- [ ] Run 5 km`);
});

it('uses the last of several answers', () => {
  const changed = fenced.replace('06:30', '07:00').replace('## Run', '## Run later');
  expect(titles(read(`${fenced}\n\nOK, changed:\n\n${changed}`))[0]).toBe('Run later');
});

it('says when the end is missing, and leaves out an activity that stops in its time', () => {
  const cut = body.slice(0, body.indexOf('end: 11:00'));
  expect(read(cut)).toMatchObject({ isCutOff: true, activities: [{ title: 'Run' }] });
  expect(titles(read(cut))).toEqual(['Run']);
});

it('tells the prompt from an answer', () => {
  expect(readAnswer(prompt)).toEqual({ problem: 'prompt' });
  expect(titles(readAnswer(`${prompt}\n\n${fenced}`))).toEqual(['Run', 'Clean the house']);
});

it.each([
  ['empty', ' \n '],
  ['nothing', 'Sorry, I can only help with recipes.\n\n## Curry\n- [ ] Rice'],
  ['nothing', 'dayflow: schedule 1\n\nend of schedule'],
  ['newer', body.replace('schedule 1', 'schedule 2')],
  ['tooBig', 'a'.repeat(MAX_ANSWER_LENGTH + 1)],
])('refuses with "%s"', (problem, text) => {
  expect(readAnswer(text)).toEqual({ problem });
});

it('takes a limited number of activities', () => {
  const many = Array.from({ length: MAX_ACTIVITIES + 3 }, () => run).join('\n\n');
  const answer = read(`dayflow: schedule 1\n${many}\nend of schedule`);
  expect(answer.activities).toHaveLength(MAX_ACTIVITIES);
  expect(answer.leftOut).toBe(3);
});

it('is quick with a long line that fits nothing', () => {
  const started = Date.now();
  const long = ' '.repeat(30_000) + '*'.repeat(30_000) + '#'.repeat(30_000);
  readAnswer(`dayflow: schedule 1\n## a\n${long}\n## ${long}`.slice(0, MAX_ANSWER_LENGTH));
  expect(Date.now() - started).toBeLessThan(1000);
});
