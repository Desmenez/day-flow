import type { Language } from '@/i18n/translate';
import { COVER_LINE, layoutFor, STEP_LINES, writingRules } from '@/features/templates/ai-prompt';
import { dateOf, shiftDate, timeOf, toWallTime } from '@/utils/wall-time';

import { PROMPT_DAYS, type BusyTime } from './busy-times';
import { END_LINE, PROMPT_LINE, START_LINE } from './read-answer';

/** Shown in the prompt until the user writes something. They can also fill it in later. */
const EMPTY_REQUEST = '[write what you want to plan here]';

type PromptOptions = {
  /** What the user wrote. */
  request: string;
  now: Date;
  timeZone: string;
  /** The app's language, for a request that doesn't show its own. */
  language: Language;
  categoryIds: string[];
  /** Only those the user chose to share. */
  busyTimes: BusyTime[];
  /** Titles of the templates the user chose to share. */
  templates: string[];
  /** Whether the answer should say what pictures to make. */
  hasPictures: boolean;
};

const dayName = (date: string) =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00Z`),
  );
/** For example "2026-12-30 Wed", the same form that the answer should have. */
const withDay = (date: string) => `${date} ${dayName(date)}`;

const languageOf = (request: string, language: Language) => {
  if (/[ก-๙]/.test(request)) return 'Thai';
  return language === 'th' && !/[a-z]/i.test(request) ? 'Thai' : 'English';
};

/** A line can't be mistaken for part of the format. */
const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();

/**
 * Everything the assistant is told. The user sees exactly this text before copying it, so
 * nothing may be added to it afterwards.
 */
export function buildSchedulePrompt(options: PromptOptions): string {
  const { request, now, timeZone, language, categoryIds, busyTimes, templates, hasPictures } =
    options;
  const wall = toWallTime(now, timeZone);
  const today = dateOf(wall);
  const dates = Array.from({ length: PROMPT_DAYS }, (_, index) => {
    const name = ['today', 'tomorrow'][index];
    return `- ${withDay(shiftDate(today, index))}${name ? ` (${name})` : ''}`;
  });
  const busy = busyTimes.map(({ start, end }) => {
    const endDay = dateOf(end) === dateOf(start) ? '' : `${withDay(dateOf(end))} `;
    return `- ${withDay(dateOf(start))} ${timeOf(start)} to ${endDay}${timeOf(end)}`;
  });

  const sections = [
    `What I want to plan:
${request.trim() || EMPTY_REQUEST}`,
    PROMPT_LINE,
    `It is now ${withDay(today)}, ${timeOf(wall)}, in the time zone ${timeZone}. The next days are:
${dates.join('\n')}`,
    busy.length > 0 &&
      `I am busy at these times. Plan around them, and don't put them in your answer:
${busy.join('\n')}`,
    templates.length > 0 &&
      `I have these saved templates:
${templates.map((title) => `- ${oneLine(title)}`).join('\n')}`,
    `Reply with only one code block, in exactly this format:`,
    layoutFor(
      `\`\`\`
${START_LINE}
timezone: ${timeZone}

## Short title
date: YYYY-MM-DD Day
start: HH:MM
end: HH:MM
category: other
reminder: 10

${COVER_LINE}One or two sentences about it.

### 🧺 What to prepare
- [ ] ![a glass of milk](picture) 🥛 Name — amount

### 📝 Steps
${STEP_LINES}

${END_LINE}
\`\`\``,
      hasPictures,
    ),
    [
      'Rules:',
      '- Start each activity with "## " and its title. Use "## " for nothing else, and "### " for the headings in it.',
      `- date: copy it from the list above, with the weekday, such as ${withDay(today)}. Years are Gregorian, as in that list, never Buddhist Era.`,
      '- start and end: 24-hour clock. An end after midnight belongs to the same activity. If I gave no time or length, choose a sensible one that has not passed.',
      `- category: one of ${categoryIds.join(', ')}.`,
      '- reminder: minutes before the start. Only 0, 10, 30, 60, 1440 or none. Use 10 if I said nothing about it.',
      '- If something repeats, write it once, on its first date, and add a line "repeat: " with daily, weekly mon,wed,fri, monthly, yearly, or for example every 2 weeks mon. Add a line "until: YYYY-MM-DD" only if I said when it ends.',
      templates.length > 0 &&
        '- If one of my saved templates fits, add a line "template: " with its exact name, and write nothing below the details.',
      '- For something simple, such as a call or a meeting, write nothing below the details. For anything with steps, such as cooking, exercise or study, write everything I need to do it.',
      ...writingRules(hasPictures),
      '- For food, add a line below the description such as "Prep 5 min · 1 serving · Easy", then "### Nutrition" with one table for one serving: columns Energy, Protein, Carbs and Fat, and one row such as 550 kcal, 23 g, 84 g, 14 g. Put the kcal of each ingredient after its amount, such as "- [ ] 🥣 Oats — 50 g — 190 kcal". These are estimates.',
      '- End with "### 💡 Tips" and a few bullet points if they are useful.',
      '- Plan only what I asked for.',
      `- Write titles, headings, tables and all text in ${languageOf(request, language)}. Keep the words before each ":" and the categories in English.`,
      `- The last line has to be "${END_LINE}".`,
      '- If I ask for a change later, send all activities again in this format.',
    ]
      .filter(Boolean)
      .join('\n'),
  ];
  return `${sections.filter(Boolean).join('\n\n')}\n`;
}
