import { hideMiniApps, listMiniApps, restoreMiniApps } from '@/features/markdown/mini-app';

import { readAnswer } from './read-answer';
import { toRow, type RowContext } from './schedule-rows';

const page = `<!DOCTYPE html>
<html>
<head><title>Servings</title><style>
#total { color: var(--text); }
</style></head>
<body>
<button id="more">+</button>
<script>
  // ## Not a heading
  if (![1, 2].includes(count)) text = \`date: \${count} ![x](y)\`;

  const list = ['- [ ] not a task'];
</script>
</body>
</html>`;
const activity = (title: string, text: string) =>
  `## ${title}\ndate: 2026-12-30 Wed\nstart: 06:30\nend: 07:15\n\n${text}`;
const answerWith = (text: string, more = '') =>
  `\`\`\`\ndayflow: schedule 1\ntimezone: Asia/Bangkok\n\n${activity('Oats', text)}\n${more}\nend of schedule\n\`\`\``;
const named = `mini app: Servings calculator\n${page}\nend of mini app`;
const steps = '- [ ] Boil water\n- [ ] Add oats';

const context: RowContext = {
  now: new Date('2026-12-29T03:32:00Z'),
  timeZone: 'Asia/Bangkok',
  answerZone: 'Asia/Bangkok',
  findCategoryId: () => undefined,
  templates: [],
  untitled: 'New activity',
  wantsPictures: true,
  wantsMiniApps: true,
  wantsOnline: true,
};
const rowsOf = (text: string, changes: Partial<RowContext> = {}) => {
  const answer = readAnswer(text);
  if (answer.problem) throw new Error(answer.problem);
  return answer.activities.map((item, index) => {
    const row = toRow(item, String(index), { ...context, ...changes });
    if (row.content.kind !== 'own') throw new Error('Not an own activity');
    return { ...row, markdown: row.content.markdown };
  });
};

it('keeps the code exactly, below the text', () => {
  const [row] = rowsOf(answerWith(`${steps}\n\n${named}`));
  expect(row?.markdown).toBe(
    `${steps}\n\n\n\`\`\`html mini app: Servings calculator\n${page}\n\`\`\``,
  );
  expect(listMiniApps(row?.markdown ?? '')).toEqual([{ title: 'Servings calculator', code: page }]);
  expect(row?.notes).toEqual([]);
});

it.each([
  ['its own code block', `mini app: Servings\n\`\`\`html\n${page}\n\`\`\`\nend of mini app`],
  ['its own code block without a last line', `mini app: Servings\n\`\`\`html\n${page}\n\`\`\``],
  ['only a code block', `\`\`\`html\n${page}\n\`\`\``],
  ['no last line', `mini app: Servings\n${page}`],
  ['a name in bold', `**Mini app: Servings**\n\n${page}\n\n**End of mini app**`],
  ['no name', `mini app:\n${page}\nend of mini app`],
])('reads one with %s', (_name, text) => {
  const more = activity('Run', '- [ ] Go');
  const [oats, run, ...others] = rowsOf(answerWith(`${steps}\n\n${text}\n\nEnjoy!`, more));
  expect(listMiniApps(oats?.markdown ?? '')).toEqual([{ title: 'Servings', code: page }]);
  expect(oats?.markdown).toMatch(/Enjoy!$/);
  expect(run?.markdown).toBe('- [ ] Go');
  expect(others).toEqual([]);
});

it('leaves out one without an end, and nothing else', () => {
  const cut = `mini app: Timer\n<!DOCTYPE html>\n<html><body>`;
  const [oats, run] = rowsOf(answerWith(`${steps}\n\n${cut}`, `\n${activity('Run', '- [ ] Go')}`));
  expect(oats?.markdown).toBe(steps);
  expect(oats?.notes).toEqual([{ kind: 'miniApp' }]);
  expect(run?.markdown).toBe('- [ ] Go');
});

it('says when the answer ends within a mini app', () => {
  const answer = readAnswer(answerWith(`${steps}\n\n${named}`).split('<script>')[0] ?? '');
  expect(answer).toMatchObject({ isCutOff: true, activities: [{ title: 'Oats' }] });
});

it('leaves out one that is too large, more than three, and all if they are off', () => {
  const large = `mini app: Big\n<p>${'x'.repeat(100_001)}</p>\nend of mini app`;
  expect(rowsOf(answerWith(large))[0]).toMatchObject({
    markdown: '',
    notes: [{ kind: 'miniApp' }],
  });
  const [many] = rowsOf(answerWith(Array(4).fill(named).join('\n\n')));
  expect(listMiniApps(many?.markdown ?? '')).toHaveLength(3);
  expect(many?.notes).toEqual([{ kind: 'miniApp' }]);
  const [off] = rowsOf(answerWith(`${steps}\n\n${named}`), { wantsMiniApps: false });
  expect(off).toMatchObject({ markdown: steps, notes: [{ kind: 'miniAppOff' }] });
});

it('keeps ordinary words and other code as they are', () => {
  const text = '- Mini app: a nice idea for later\n\n```js\nrun();\n```';
  const [row] = rowsOf(answerWith(text));
  expect(row?.markdown).toContain('Mini app: a nice idea for later');
  expect(listMiniApps('```html\n<p>Lesson</p>\n```')).toEqual([]);
});

it('reads a very long answer quickly', () => {
  const start = Date.now();
  readAnswer(answerWith('mini app: x\n'.repeat(20_000)));
  readAnswer(answerWith(`mini app: x\n<p>\n${'\n'.repeat(200_000)}`));
  readAnswer(answerWith(`mini app: x\n${' '.repeat(400_000)}`));
  expect(Date.now() - start).toBeLessThan(2000);
});

it('hides the code while editing, and puts it back', () => {
  const [row] = rowsOf(answerWith(`${steps}\n\n${named}\n\nEnjoy!`));
  const { text, miniApps } = hideMiniApps(row?.markdown ?? '');
  expect(text).toBe(`${steps}\n\n\n[mini app 1: Servings calculator]\n\n\nEnjoy!`);
  expect(restoreMiniApps(text, miniApps)).toBe(row?.markdown);
  const renamed = restoreMiniApps('[mini app 1: Portions]', miniApps);
  expect(listMiniApps(renamed)).toEqual([{ title: 'Portions', code: page }]);
  expect(restoreMiniApps('[mini app 2: Other]', miniApps)).toBe('[mini app 2: Other]');
  expect(listMiniApps(restoreMiniApps('Only text', miniApps))).toEqual([]);
});

it('keeps code that has code signs in it', () => {
  const code = '<script>const a = `\n```\n`;</script>\n</html>';
  const [row] = rowsOf(answerWith(`mini app: A \`b\` \\ {c}\n${code}\nend of mini app`));
  expect(listMiniApps(row?.markdown ?? '')).toEqual([{ title: 'A b c', code }]);
});
