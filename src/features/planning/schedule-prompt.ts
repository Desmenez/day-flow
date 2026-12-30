import type { Language } from '@/i18n/translate';
import { PICTURE_WORDS_RULE, STEP_LINES, STEP_RULE } from '@/features/templates/ai-prompt';
import { dateOf, shiftDate, timeOf, toWallTime } from '@/utils/wall-time';

import { PROMPT_DAYS, type BusyTime } from './busy-times';
import { END_LINE, PROMPT_LINE, START_LINE } from './read-answer';
import { END_MINI_APP_LINE, MINI_APP_LINE } from './take-mini-apps';
import type { When } from './when';

/** Shown in the prompt until the user writes something. They can also fill it in later. */
const EMPTY_REQUEST = '[write what you want to plan here]';

type PromptOptions = {
  /** What the user wrote. */
  request: string;
  /** Added to it, unless the AI decides. */
  when?: When;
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
  /** Whether the answer may have small web pages, such as a servings calculator. */
  hasMiniApps: boolean;
  /** Whether the answer may ask for weather, maps, photos and currency. */
  hasOnline: boolean;
};

/**
 * Assistants tend to use everything they are told about. So these parts aren't in the format, and
 * come after this rule. The user asked for that (decision 82), and later for pictures in every
 * recipe (decision 83) and nutrition for all food (decision 108). This rule names those exceptions,
 * or they would say opposite things.
 */
const optionalRule = (hasPictures: boolean) =>
  `- Most activities need none of these parts. The one exception is food, also if I didn't ask for it: everything to eat or drink has nutrition${hasPictures ? ', and every food recipe has pictures' : ''}. Add any other part only if I asked for it, or if the activity is hard to do without it. If you aren't sure, leave it out. If I ask for one, now or later, always add it. Don't tell me what you left out.`;

const PICTURE_RULES = [
  '- Pictures: Always include pictures for food recipes, including one finished dish and one picture for each ingredient. For other activities, include pictures only when requested or when they help explain an exercise. Write only words, and my app makes the picture. Put the one of the finished dish or result on a line of its own above the description, and the others in each ingredient or exercise, right after "- [ ] ". Write them exactly like these, always with the word picture in the round brackets and never a link: "![a glass of chocolate shake](picture)" and "- [ ] ![a glass of milk](picture) 🥛 Milk — 200 ml". At most 10 in one activity: if a recipe has more ingredients, write them all, but leave out the pictures of the least important ones.',
  PICTURE_WORDS_RULE,
];

const NUTRITION_RULE =
  '- Nutrition: always for a recipe, a meal, a snack or a drink, because my app adds up what I eat. Nothing else has it. Add a line below the description such as "Prep 5 min · 1 serving · Easy", then "### Nutrition" with one table for one serving: columns Energy, Protein, Carbs and Fat, and one row such as 550 kcal, 23 g, 84 g, 14 g. If I only want to eat something and not make it, write only this table. Put the kcal of each ingredient after its amount, such as "- [ ] 🥣 Oats — 50 g — 190 kcal". These are estimates.';

const TIPS_RULE =
  '- Tips: only for something important that isn\'t in the steps. End with "### 💡 Tips" and at most 3 bullet points.';

/** The colours are the names in `mini-app-page.ts`. */
const MINI_APP_RULES = [
  `- Mini app: a small interactive page. Only if I asked for one, or if the activity needs something that a list can't do, such as timing many intervals or testing me on words. Not for a recipe with fixed amounts, a trip, an errand or a habit. At most one in an activity, at its end, inside the same code block: write the line "${MINI_APP_LINE} " with a short name, then one complete HTML page from <!DOCTYPE html> to </html>, then the line "${END_MINI_APP_LINE}".`,
  '- A mini app has all its CSS and JavaScript in the page, and works without internet: no libraries, links, images, web fonts or emoji pictures from the web. Draw charts with SVG. Keep it under 250 lines, and test in your head that every button works.',
  '- A mini app remembers: after every change, save all entries, choices and ticks with localStorage under one key, and read them again at the start. If the plan repeats, each new date starts with what was saved last. So save ticks and counts of one day together with that date, and start them empty on another day, but keep amounts, settings and logs. Keep only the last 400 records of a log.',
  '- A mini app fits a phone 340 pixels wide: one column, buttons at least 48 pixels high, no fixed or full-screen height, rounded cards and clear numbers. Use only these colours, which my app sets: var(--bg), var(--card), var(--text), var(--muted), var(--line), var(--accent), var(--on-accent), var(--danger), var(--blue), var(--yellow), var(--green).',
  '- Keep the steps and items as "- [ ] " lines above it, because my app counts those. Don\'t repeat them in the mini app, unless it calculates their amounts.',
  "- No mini app for weather, a map, photos or exchange rates, because it can't load anything.",
];

/** The lines that `online-part.ts` reads. */
const ONLINE_RULE =
  '- Live data: my app can show the weather, a map, photos and exchange rates. Weather only for something outdoors that depends on it, a map only for a place that I have to find, a rate only if I pay in another currency, and photos only if I ask for them. Write each on a line of its own between the other parts, exactly like these: "🌐 weather: Chiang Mai", "🌐 map: Wat Phra Singh, Chiang Mai", "🌐 photos: Wat Phra Singh", "🌐 currency: 100 USD to THB". For weather, write only the nearest city. For a map, write one real, well-known place and its city. Don\'t write the weather or a rate yourself.';

const dayName = (date: string) =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00Z`),
  );
/** For example "2026-12-30 Wed", the same form that the answer should have. */
const withDay = (date: string) => `${date} ${dayName(date)}`;

const LAST_DAY_OF_WEEK = 6;

function whenLine(when: When, today: string): string {
  if (when === 'today') return `When: today, ${withDay(today)}.`;
  if (when === 'week') {
    return `When: in the next 7 days, until ${withDay(shiftDate(today, LAST_DAY_OF_WEEK))}.`;
  }
  const { date, time, end, endDate } = when;
  const endDay = endDate ? `${withDay(endDate)}, ` : '';
  const times = time ? `, ${time}${end ? ` to ${endDay}${end}` : ''}` : '';
  return `When: ${withDay(date)}${times}.`;
}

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
  const { request, when, now, timeZone, language, categoryIds, busyTimes, templates, hasPictures } =
    options;
  const { hasMiniApps, hasOnline } = options;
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
${request.trim() || EMPTY_REQUEST}${when ? `\n${whenLine(when, today)}` : ''}`,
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
    `\`\`\`
${START_LINE}
timezone: ${timeZone}

## Short title
date: YYYY-MM-DD Day
start: HH:MM
end: HH:MM
category: other
reminder: 10

One or two sentences about it.

### 🧺 What to prepare
- [ ] 🥛 Name — amount

### 📝 Steps
${STEP_LINES}

${END_LINE}
\`\`\``,
    [
      'Rules:',
      '- Start each activity with "## " and its title. Use "## " for nothing else, and "### " for the headings in it.',
      `- date: copy it from the list above, with the weekday, such as ${withDay(today)}. Years are Gregorian, as in that list, never Buddhist Era.`,
      '- start and end: 24-hour clock. An end after midnight belongs to the same activity. If I gave no time or length, choose a sensible one that has not passed.',
      `- category: one of ${categoryIds.join(', ')}. Only if it clearly belongs to more than one, write them with commas and the main one first, such as cooking, family-friends.`,
      '- reminder: minutes before the start. Only 0, 10, 30, 60, 1440 or none. Use 10 if I said nothing about it.',
      '- If something repeats, write it once, on its first date, and add a line "repeat: " with daily, weekly mon,wed,fri, monthly, yearly, or for example every 2 weeks mon. Add a line "until: YYYY-MM-DD" only if I said when it ends.',
      templates.length > 0 &&
        '- If one of my saved templates fits, add a line "template: " with its exact name, and write nothing below the details.',
      '- Use only what each activity needs. The format shows what is possible, not what has to be filled in, so leave out a description, a heading or a list that adds nothing.',
      '- For something simple, such as a call, a meeting, an errand or a habit, write nothing below the details. For something with steps, such as cooking, exercise, study or a trip, write what I need to do it, in as few steps as it takes.',
      STEP_RULE,
      '- Write each ingredient, item or exercise on one line: "- [ ] ", one fitting emoji, its name, " — " and the amount.',
      `- A table only where it is clearer than a list. No ${hasPictures ? '' : 'pictures, '}links or HTML${hasMiniApps ? ', except in a mini app' : ''}.`,
      '- Plan only what I asked for.',
      `- Write titles, headings, tables and all text in ${languageOf(request, language)}. Keep the words before each ":" and the categories in English.`,
      `- The last line has to be "${END_LINE}".`,
      '- If I ask for a change later, send all activities again in this format.',
    ]
      .filter(Boolean)
      .join('\n'),
    [
      'Optional parts:',
      optionalRule(hasPictures),
      NUTRITION_RULE,
      TIPS_RULE,
      ...(hasPictures ? PICTURE_RULES : []),
      hasOnline && ONLINE_RULE,
      ...(hasMiniApps ? MINI_APP_RULES : []),
    ]
      .filter(Boolean)
      .join('\n'),
  ];
  return `${sections.filter(Boolean).join('\n\n')}\n`;
}
