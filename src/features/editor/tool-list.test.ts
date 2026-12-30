import type { TasksBlock } from '@/features/markdown/blocks/block';
import { readDoc } from '@/features/markdown/blocks/read-blocks';
import { listMiniApps, writeMiniApp } from '@/features/markdown/mini-app';
import { translate, type Language } from '@/i18n/translate';
import type { Translate } from '@/i18n/use-i18n';

import { cleanRows, ingredientsOf, readNumber, TOOLS } from './tool-list';

const LANGUAGES: Language[] = ['en', 'th'];

describe.each(LANGUAGES)('tools in %s', (language) => {
  const t: Translate = (key, values) => translate(language, key, values);

  it.each(TOOLS.map((tool) => [tool.kind, tool] as const))('%s is a mini app', (kind, tool) => {
    const title = t(`tool.${kind}`);
    const fields = Object.fromEntries((tool.fields ?? []).map(({ key, start }) => [key, start]));
    const rows = cleanRows([...(tool.rows?.(t, []).start ?? []), ['Rice', '150 g']]);
    const app = tool.build(language, { title, fields, rows }, t);
    expect(listMiniApps(writeMiniApp(app))).toEqual([app]);
    expect(app.title).toBe(title);
    // What the tool was given, without its script.
    const [data = ''] = /^var D=.*$/m.exec(app.code) ?? [];
    expect(data).not.toMatch(/undefined|null|NaN/);
    expect(app.code).not.toMatch(/https?:/);
  });
});

it('takes the ingredients of the plan', () => {
  const { blocks } = readDoc('- [ ] 🍚 **Rice** — 150 g — 540 kcal\n- [ ] Egg — 1\n- [ ] Salt');
  expect(ingredientsOf(blocks as TasksBlock[])).toEqual([
    ['Rice', '150 g'],
    ['Egg', '1'],
  ]);
});

it('reads numbers as people write them', () => {
  expect(readNumber('1,500 บาท', 1)).toBe(1500);
  expect(readNumber('๑๐', 1)).toBe(10);
  expect(readNumber('0', 4)).toBe(4);
  expect(readNumber('many', 4)).toBe(4);
  expect(readNumber(undefined, 4)).toBe(4);
});
