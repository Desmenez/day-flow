import type { Language } from '@/i18n/translate';

const LANGUAGE_NAME: Record<Language, string> = { en: 'English', th: 'Thai' };

type Outline = { request: string; sections: string };

const CHECKLIST = '- [ ] one step per line';

const RECIPE: Outline = {
  request: 'Write a recipe for: [what you want to cook]',
  sections: `## Nutrition
(a table)

## Ingredients
- [ ] one ingredient per line, with the amount

## Instructions
${CHECKLIST}`,
};

const WORKOUT: Outline = {
  request: 'Write a workout for: [your goal, level and equipment]',
  sections: `## Warm-up
${CHECKLIST}

## Exercises
- [ ] one exercise per line, with sets, repetitions and rest

## Cool-down
${CHECKLIST}`,
};

const STUDY: Outline = {
  request: 'Write a study or reading session for: [topic or book]',
  sections: `## Goal
(one or two sentences)

## Steps
${CHECKLIST}

## Notes to remember
(short bullet points)`,
};

const GENERAL: Outline = {
  request: 'Write a step-by-step plan for: [the activity]',
  sections: `## What you need
- [ ] one item per line

## Steps
${CHECKLIST}`,
};

const OUTLINES: Partial<Record<string, Outline>> = {
  cooking: RECIPE,
  meals: RECIPE,
  exercise: WORKOUT,
  study: STUDY,
  reading: STUDY,
};

type PromptOptions = { language: Language; categoryId: string; categoryIds: string[] };

/** A prompt that makes any assistant answer in the layout the app reads best. */
export function buildAiPrompt({ language, categoryId, categoryIds }: PromptOptions): string {
  const { request, sections } = OUTLINES[categoryId] ?? GENERAL;
  const languageName = LANGUAGE_NAME[language];

  return `${request}

Reply with only one Markdown code block, in exactly this format:

---
title: Short title
category: ${categoryId}
duration: 30
tags:
  - example
---

${sections}

Rules:
- category must be one of: ${categoryIds.join(', ')}.
- duration is the total time in minutes, as a number only.
- Use "- [ ]" for everything that can be ticked off.
- Do not use HTML.
- Write the content in ${languageName}. Keep the words title, category, duration and tags, and the category itself, in English.
`;
}
