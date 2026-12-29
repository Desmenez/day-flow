import { readOnlineParts, writeOnlinePart } from './online-part';
import { parseMarkdown } from './parse-markdown';
import { readRichText, toRichText } from './rich-text';

const read = (markdown: string) => {
  const [node] = parseMarkdown(markdown).children;
  return node?.type === 'paragraph' ? readOnlineParts(node) : undefined;
};

it('reads the four kinds', () => {
  expect(read('🌐 weather: Chiang Mai\n🌐 Map:  วัดพระสิงห์, เชียงใหม่ ')).toEqual([
    { kind: 'weather', words: 'Chiang Mai' },
    { kind: 'map', words: 'วัดพระสิงห์, เชียงใหม่' },
  ]);
  expect(read('🌐 photo: Wat Phra Singh')).toEqual([{ kind: 'photos', words: 'Wat Phra Singh' }]);
  expect(read('🌐 currency: 1,500.50 thb → JPY')).toEqual([
    { kind: 'currency', amount: 1500.5, from: 'THB', to: 'JPY' },
  ]);
  expect(read('🌐 currency: USD to THB')?.[0]).toMatchObject({ amount: 1 });
});

it.each([
  'map: Chiang Mai',
  '🌐 The weather: nice',
  '🌐 weather: ...',
  '🌐 currency: a lot of money',
  '🌐 currency: 0 USD to THB',
  '🌐 weather: Chiang Mai\nBring a hat',
  `🌐 map: ${'x'.repeat(101)}`,
])('leaves other text as it is: %s', (text) => expect(read(text)).toBeUndefined());

it('stays the same in the editor', () => {
  for (const part of ['🌐 weather: Chiang Mai', '🌐 currency: 100 USD to THB']) {
    const kept = readRichText(toRichText(part, []));
    const markdown = typeof kept === 'string' ? kept : JSON.stringify(kept);
    expect(markdown).toContain(part);
    expect(read(part)?.map(writeOnlinePart)).toEqual([part]);
  }
});
