import { applyPaste, EMPTY_DRAFT, validateDraft } from './template-draft';

const RECIPE = `---
title: Grilled Chicken with Garlic
category: cooking
duration: 30
tags:
  - healthy
  - high-protein
---

# Grilled Chicken

- [ ] Chop
`;

const findCategoryId = (name: string) => (name === 'cooking' ? 'cooking' : undefined);

describe('applyPaste', () => {
  it('fills empty fields and keeps the Markdown unchanged', () => {
    expect(applyPaste(EMPTY_DRAFT, RECIPE, findCategoryId)).toEqual({
      frontMatterIsInvalid: false,
      draft: {
        title: 'Grilled Chicken with Garlic',
        description: '',
        categoryId: 'cooking',
        moreCategories: '',
        duration: '30',
        tags: 'healthy, high-protein',
        markdown: RECIPE,
      },
    });
  });

  it('does not replace what the user already entered', () => {
    const draft = { ...EMPTY_DRAFT, title: 'Mine', categoryId: 'meals', duration: '10' };
    expect(applyPaste(draft, RECIPE, findCategoryId).draft).toMatchObject({
      title: 'Mine',
      categoryId: 'meals',
      duration: '10',
      tags: 'healthy, high-protein',
    });
  });

  it('reads an answer wrapped in a code block', () => {
    const { draft } = applyPaste(EMPTY_DRAFT, `\`\`\`markdown\n${RECIPE}\`\`\``, findCategoryId);
    expect(draft).toMatchObject({ duration: '30', markdown: RECIPE });
  });

  it.each(['```', '```markdown'])('leaves out text around a code block with %s', (fence) => {
    const answer = `Here is your recipe:\n\n${fence}\n${RECIPE}\n~~~text\n8 min\n~~~\n\`\`\`\n\nEnjoy!`;
    const { draft } = applyPaste(EMPTY_DRAFT, answer, findCategoryId);
    expect(draft).toMatchObject({
      duration: '30',
      markdown: `${RECIPE}\n~~~text\n8 min\n~~~\n`,
    });
  });

  it('keeps all of a text that only has a code block in it', () => {
    const texts = ['Intro\n\n```\nnpm install\n```\nEnd', `${RECIPE}\n~~~\n---\na: 1\n---\n~~~\n`];
    for (const text of texts) {
      expect(applyPaste(EMPTY_DRAFT, text, findCategoryId).draft.markdown).toBe(text);
    }
  });

  it('uses the first heading when there is no title', () => {
    const { draft } = applyPaste(EMPTY_DRAFT, 'Intro\n\n# **ไก่** ย่าง', findCategoryId);
    expect(draft.title).toBe('ไก่ ย่าง');
  });

  it('ignores an unknown category and reports broken front matter', () => {
    const unknown = applyPaste(EMPTY_DRAFT, '---\ncategory: space\n---', findCategoryId);
    expect(unknown.draft.categoryId).toBe('other');
    const broken = applyPaste(EMPTY_DRAFT, '---\ntitle: [x\n---\n# Hi', findCategoryId);
    expect(broken).toMatchObject({ frontMatterIsInvalid: true, draft: { title: 'Hi' } });
  });
});

describe('validateDraft', () => {
  it('prepares a draft for saving', () => {
    const draft = { ...EMPTY_DRAFT, title: ' Tea ', tags: '#quick, , hot drink', markdown: ' a ' };
    expect(validateDraft(draft)).toEqual({
      ok: true,
      input: {
        title: 'Tea',
        description: '',
        categoryId: 'other',
        moreCategories: '',
        durationMinutes: null,
        tags: ['quick', 'hot drink'],
        markdown: ' a ',
      },
    });
  });

  it('needs a title and a sensible duration', () => {
    expect(validateDraft({ ...EMPTY_DRAFT, duration: '1.5' })).toEqual({
      ok: false,
      errors: { title: true, duration: true },
    });
  });
});
