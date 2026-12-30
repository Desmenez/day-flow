import type { Language } from '@/i18n/translate';

const LANGUAGE_NAME: Record<Language, string> = { en: 'English', th: 'Thai' };

type Outline = { request: string; sections: string };

const CHECKLIST = '- [ ] one step per line';

/** The two lines of a step that Dayflow shows as a step with an explanation. */
export const STEP_LINES = `- [ ] 🥣 **Short name of the step**
  What exactly to do, with amounts and times.`;

/** How a picture is asked for in the layouts. Dayflow has it made from these words. */
const COVER_LINE = '![a glass of chocolate shake](picture)\n\n';

/** The layouts have pictures. This takes them out when the user doesn't want any. */
const layoutFor = (layout: string, hasPictures: boolean): string =>
  hasPictures ? layout : layout.replace(/!\[[^\]\n]*\]\(picture\)(?: |\n\n)/g, '');

/** How a step is written, in both prompts. */
export const STEP_RULE =
  '- Write each step on two lines: "- [ ] ", one fitting emoji and its short name in bold, then the explanation on the next line, indented by two spaces. Don\'t number the steps.';

/** What the words of a picture are like, in both prompts. */
export const PICTURE_WORDS_RULE =
  "- In the square brackets, say in 3 to 10 English words what the photo shows, as something easy to recognise. Show food in a bowl, glass or spoon, not in its package. No people's names, brands or private details.";

const writingRules = (hasPictures: boolean): string[] => [
  STEP_RULE,
  `- Write each ingredient, item or exercise on one line: "- [ ] ", ${hasPictures ? 'its picture, ' : ''}one fitting emoji, its name, " — " and the amount.`,
  ...(hasPictures ? PICTURE_RULES : []),
  `- Tables are fine where they help. No ${hasPictures ? 'other pictures' : 'pictures'}, links or HTML.`,
];

const PICTURE_RULES = [
  '- Pictures: write only words, and my app makes the picture. Use exactly this form, always with the word picture in the round brackets and never a link: ![a bowl of rolled oats](picture)',
  '- Put one picture on the first line of the text, for the finished result, and one in each ingredient, item or exercise, right after "- [ ] ". None in the steps, and at most 10 in one activity.',
  PICTURE_WORDS_RULE,
];

const RECIPE: Outline = {
  request: 'Write a recipe for: [what you want to cook]',
  sections: `${COVER_LINE}One or two sentences about the dish.

Prep 5 min · 1 serving · Easy

## Nutrition
| Energy | Protein | Carbs | Fat |
| --- | --- | --- | --- |
| 550 kcal | 23 g | 84 g | 14 g |

## 🛒 Ingredients
- [ ] ![a bowl of rolled oats](picture) 🥣 Oats — 50 g — 190 kcal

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
- [ ] ![a person doing a squat in a gym](picture) 🏋️ Squats — 3 sets of 12, 60 seconds of rest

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
- [ ] ![a set of house keys](picture) 🔑 Name — amount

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

type PromptOptions = {
  language: Language;
  categoryId: string;
  categoryIds: string[];
  hasPictures: boolean;
};

/** A prompt that makes any assistant answer in the layout the app reads best. */
export function buildAiPrompt(options: PromptOptions): string {
  const { language, categoryId, categoryIds, hasPictures } = options;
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

${layoutFor(sections, hasPictures)}

Rules:
- category must be one of: ${categoryIds.join(', ')}. Only if it clearly belongs to more than one, write them with commas and the main one first.
- duration is the total time in minutes, as a number only.
- Use "- [ ]" for everything that can be ticked off.
${writingRules(hasPictures).join('\n')}
- Write all content, also the headings, facts and table, in ${languageName}. Keep the words title, category, duration and tags, and the category itself, in English.
`;
}
