import { listTasks } from './list-tasks';
import { parseMarkdown } from './parse-markdown';

const list = (markdown: string) => listTasks(parseMarkdown(markdown));

// Saved ticks depend on this order. If a parser upgrade breaks this test, existing
// activities would show ticks on the wrong steps.
it('lists every checkbox in document order', () => {
  const markdown = `---
title: x
---
# Plan

- [ ] onion
  - [x] chop
  - [ ] chop
- plain
  - [ ] ใต้รายการ
- [ ]

1. [ ] numbered

> - [ ] in a quote

\`\`\`
- [ ] code
\`\`\`

| a |
|---|
| - [ ] cell |

- [ ] **bold** and [link](https://example.com)
`;
  expect(list(markdown).map(({ text, checked }) => [text, checked])).toEqual([
    ['onion', false],
    ['chop', true],
    ['chop', false],
    ['ใต้รายการ', false],
    ['numbered', false],
    ['in a quote', false],
    ['bold and link', false],
  ]);
});

it('knows the headings and list items above each checkbox', () => {
  const tasks = list('- [ ] a\n\n# One\n\n## Two\n\n- [ ] b\n  - [ ] c\n\n# Three\n\n- [ ] d');
  expect(tasks.map(({ text, sections, parents }) => [text, sections, parents])).toEqual([
    ['a', [], []],
    ['b', ['One', 'Two'], []],
    ['c', ['One', 'Two'], ['b']],
    ['d', ['Three'], []],
  ]);
});
