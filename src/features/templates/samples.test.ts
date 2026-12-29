import palette from '@/theme/palette.json';

import { buildAiPrompt } from './ai-prompt';
import { getSamples } from './samples';
import { applyPaste, EMPTY_DRAFT } from './template-draft';

const categoryIds = Object.keys(palette.light)
  .filter((name) => name.startsWith('category-'))
  .map((name) => name.replace('category-', ''));

it.each(['en', 'th'] as const)('has complete samples in %s', (language) => {
  const samples = getSamples(language);
  expect(samples).toHaveLength(4);
  for (const { categoryId, durationMinutes, tags, markdown } of samples) {
    expect(categoryIds).toContain(categoryId);
    expect(durationMinutes).toBeGreaterThan(0);
    expect(tags.length).toBeGreaterThan(0);
    expect(markdown).toContain('- [ ] ');
  }
});

it('asks for a format that the app can read back', () => {
  const prompt = buildAiPrompt({
    language: 'th',
    categoryId: 'cooking',
    categoryIds,
    hasPictures: true,
  });
  const example = prompt.slice(prompt.indexOf('---\n'), prompt.indexOf('\nRules:'));
  const { draft, frontMatterIsInvalid } = applyPaste(EMPTY_DRAFT, example, (id) => id);

  expect(frontMatterIsInvalid).toBe(false);
  expect(draft).toMatchObject({ categoryId: 'cooking', duration: '30', tags: 'example' });
  expect(prompt).toContain('Write all content, also the headings, facts and table, in Thai');
});
