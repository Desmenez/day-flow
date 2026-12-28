import type { Nodes } from 'mdast';

import { readFrontMatter } from './front-matter';
import { formatText } from './format-text';
import { isRemoteImage, isSafeLink } from './links';
import { parseMarkdown } from './parse-markdown';
import { getColumnWidths } from './table-layout';
import { unwrapCodeFence } from './unwrap-code-fence';
import { withoutRepeatedTitle } from './without-repeated-title';

const read = (yaml: string) => readFrontMatter(parseMarkdown(`---\n${yaml}\n---\n\n# Hi`));

describe('parseMarkdown', () => {
  it('finds tasks, but not inside code blocks', () => {
    const states: boolean[] = [];
    const visit = (node: Nodes) => {
      if (node.type === 'listItem' && typeof node.checked === 'boolean') states.push(node.checked);
      if ('children' in node) node.children.forEach(visit);
    };
    visit(parseMarkdown('- [ ] a\n  - [x] ข\n- plain\n\n```\n- [ ] code\n```'));
    expect(states).toEqual([false, true]);
  });
});

describe('readFrontMatter', () => {
  it('reads the fields the app uses', () => {
    expect(read('title: ไก่ย่าง\ncategory: cooking\nduration: 30\ntags:\n  - a\n  - 2')).toEqual({
      status: 'ok',
      values: { title: 'ไก่ย่าง', category: 'cooking', durationMinutes: 30, tags: ['a', '2'] },
    });
  });

  it.each([
    ['30', 30],
    ['"45 minutes"', 45],
    ['20 นาที', 20],
    ['1 hour', undefined],
    ['0', undefined],
    ['-5', undefined],
    ['99999', undefined],
  ])('reads duration %s as %s', (duration, expected) => {
    const result = read(`duration: ${duration}`);
    expect(result.status === 'ok' && result.values.durationMinutes).toBe(expected);
  });

  it('accepts tags as a comma-separated line', () => {
    expect(read('tags: quick, healthy')).toMatchObject({ values: { tags: ['quick', 'healthy'] } });
  });

  it('reports broken YAML without failing', () => {
    expect(read('title: [oops')).toEqual({ status: 'invalid' });
    expect(read('just text')).toEqual({ status: 'invalid' });
  });

  it('ignores a horizontal rule and empty front matter', () => {
    expect(readFrontMatter(parseMarkdown('# Hi\n\n---\n\ntext'))).toEqual({ status: 'none' });
    expect(read('')).toEqual({ status: 'none' });
  });
});

describe('unwrapCodeFence', () => {
  it('removes a wrapper around the whole document', () => {
    expect(unwrapCodeFence('```markdown\n# Hi\n- [ ] a\n```')).toBe('# Hi\n- [ ] a\n');
    expect(unwrapCodeFence('\n````\n# Hi\n````\n')).toBe('# Hi\n');
  });

  it('keeps code blocks inside the wrapper', () => {
    const inner = '# Hi\n```js\nx\n```\nend';
    expect(unwrapCodeFence(`\`\`\`md\n${inner}\n\`\`\``)).toBe(`${inner}\n`);
  });

  it.each([
    '# Hi\n```\ncode\n```',
    '```js\ncode\n```',
    '```\none\n```\ntext\n```\ntwo\n```',
    '',
    '```',
  ])('leaves other text alone: %j', (text) => {
    expect(unwrapCodeFence(text)).toBe(text);
  });
});

describe('formatText', () => {
  const at = (position: number) => ({ start: position, end: position });

  it('adds, swaps and removes a line prefix', () => {
    const task = formatText('one\ntwo', at(5), 'task');
    expect(task).toEqual({ text: 'one\n- [ ] two', selection: at(13) });
    const bullet = formatText(task.text, task.selection, 'bullet');
    expect(bullet.text).toBe('one\n- two');
    expect(formatText(bullet.text, bullet.selection, 'bullet').text).toBe('one\ntwo');
  });

  it('formats every selected line and keeps indentation', () => {
    expect(formatText('a\n\n  b', { start: 0, end: 6 }, 'task').text).toBe('- [ ] a\n\n  - [ ] b');
  });

  it('starts a list on an empty line', () => {
    expect(formatText('', at(0), 'task').text).toBe('- [ ] ');
  });

  it('wraps the selection in bold', () => {
    expect(formatText('a bc', { start: 2, end: 4 }, 'bold')).toEqual({
      text: 'a **bc**',
      selection: { start: 4, end: 6 },
    });
  });
});

it('allows only safe links and images', () => {
  expect(['https://a.co', 'mailto:a@b.co', 'tel:123'].every(isSafeLink)).toBe(true);
  expect(['javascript:alert(1)', 'intent://x', 'file:///x', './a.md'].some(isSafeLink)).toBe(false);
  expect(isRemoteImage('https://a.co/x.jpg')).toBe(true);
  expect(['./x.jpg', 'http://a.co/x.jpg', 'file:///x.jpg'].some(isRemoteImage)).toBe(false);
});

describe('getColumnWidths', () => {
  it('fills the available width', () => {
    const widths = getColumnWidths([['a', 'bbbbbbbbbbbb']], 400);
    expect(widths[0]! + widths[1]!).toBeCloseTo(400);
    expect(widths[1]!).toBeGreaterThan(widths[0]!);
  });

  it('lets wide tables overflow, and copes with missing cells', () => {
    const long = 'x'.repeat(100);
    expect(getColumnWidths([[long, long, long], ['a']], 300)).toEqual([220, 220, 220]);
  });
});

it('leaves out a first heading that repeats the title', () => {
  const types = (source: string, title: string) =>
    withoutRepeatedTitle(parseMarkdown(source).children, title).map((node) => node.type);

  expect(types('---\na: 1\n---\n\n# Tea\n\nHot', 'Tea')).toEqual(['yaml', 'paragraph']);
  expect(types('# Green tea\n\nHot', 'Tea')).toEqual(['heading', 'paragraph']);
  expect(types('Hot\n\n# Tea', 'Tea')).toEqual(['paragraph', 'heading']);
  expect(types('', 'Tea')).toEqual([]);
});
