import type { Language } from '@/i18n/translate';

const LANGUAGE_NAME: Record<Language, string> = { en: 'English', th: 'Thai' };

type Outline = { request: string; sections: string };

const CHECKLIST = '- [ ] one step per line';

/** The two lines of a step that Dayflow shows as a step with an explanation. */
export const STEP_LINES = `- [ ] 🥣 **Short name of the step**
  What exactly to do, with amounts and times.`;

/** What makes a plan easy to follow, in both prompts. */
export const WRITING_RULES = [
  '- Write each step on two lines: "- [ ] ", one fitting emoji and its short name in bold, then the explanation on the next line, indented by two spaces. Don\'t number the steps.',
  '- Write each ingredient, item or exercise on one line: "- [ ] ", one fitting emoji, its name, " — " and the amount.',
  '- Tables are fine where they help. No pictures, links or HTML.',
];

const RECIPE: Outline = {
  request: 'Write a recipe for: [what you want to cook]',
  sections: `One or two sentences about the dish.

Prep 5 min · 1 serving · Easy

## Nutrition
| Energy | Protein | Carbs | Fat |
| --- | --- | --- | --- |
| 550 kcal | 23 g | 84 g | 14 g |

## 🛒 Ingredients
- [ ] 🥣 Oats — 50 g — 190 kcal

## 👩‍🍳 Instructions
${STEP_LINES}

## 💡 Tips
- a few useful tips`,
};

const WORKOUT: Outline = {
  request: 'Write a workout for: [your goal, level and equipment]',
  sections: `## Warm-up
${CHECKLIST}

## Exercises
- [ ] 🏋️ Squats — 3 sets of 12, 60 seconds of rest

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
  sections: `One or two sentences about it.

## 🧺 What you need
- [ ] 🔑 Name — amount

## 📝 Steps
${STEP_LINES}`,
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
${WRITING_RULES.join('\n')}
- Write all content, also the headings, facts and table, in ${languageName}. Keep the words title, category, duration and tags, and the category itself, in English.
`;
}
