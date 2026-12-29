import type { Image, ImageReference, Nodes } from 'mdast';

import type { ActivitySummary, OwnContent } from '@/db/repositories/activity-repository';
import type { TemplateSummary } from '@/db/repositories/template-repository';
import {
  checkedDates,
  checkedPlans,
  findOverlaps,
  searchRange,
  type Overlapping,
} from '@/features/activities/overlaps';
import {
  firstOf,
  movePlanTo,
  planMoments,
  planOf,
  setEndTime,
  suggestPlan,
  type PlanChoice,
  type PlanError,
} from '@/features/activities/plan';
import { findPlanProblems } from '@/features/activities/plan-problems';
import { shortenTitle } from '@/features/activities/shorten-title';
import { wordsOf, writeMiniApp, type MiniApp } from '@/features/markdown/mini-app';
import { parseMarkdown } from '@/features/markdown/parse-markdown';
import { photoIdOf } from '@/features/markdown/photo-text';
import { takeAskedPictures, type AskedPicture } from '@/features/photos/asked-pictures';
import { DEFAULT_REMINDER, REMINDER_CHOICES } from '@/features/reminders/reminders';
import { DEFAULT_CATEGORY_ID } from '@/features/templates/template-draft';
import { dateOf, shiftDate, toWallTime, type WallTime } from '@/utils/wall-time';

import type { AnswerActivity } from './read-answer';
import { isOtherWeekday, readDate, readReminder, readRepeat, readTime } from './read-values';
import { MINI_APP_MARK } from './take-mini-apps';
import { takeOnlineParts } from './take-online-parts';

/** Without mini apps. A long recipe is about 10 KB. */
const MAX_TEXT_LENGTH = 20_000;
/** Each is a web page of its own on the screen. */
const MAX_MINI_APPS = 3;
/** Further away is more likely a mistake than a plan. */
const FAR_DAYS = 366;

/** Something in the answer that wasn't clear or wasn't used, for the user to check. */
export type RowNote =
  | { kind: 'weekday' | 'far' | 'duplicate' | 'repeat' | 'reminder' | 'pictures' | 'shortened' }
  | { kind: 'miniApp' | 'miniAppOff' | 'onlineOff' | 'onlineMany' }
  | { kind: 'category' | 'noTemplate' | 'manyTemplates'; name: string };

/** These could put something wrong in the calendar, so the user has to choose it. */
const UNSURE: readonly RowNote['kind'][] = [
  'weekday',
  'far',
  'duplicate',
  'repeat',
  'noTemplate',
  'manyTemplates',
];

export type RowContent =
  | ({ kind: 'own' } & OwnContent)
  | { kind: 'template'; id: string; title: string; categoryId: string };

/** One activity from an answer, as it will be saved if it is chosen. */
export type ScheduleRow = {
  key: string;
  content: RowContent;
  choice: PlanChoice;
  /** The answer didn't say this clearly, so the time in `choice` is only a suggestion. */
  missing?: 'date' | 'time';
  notes: RowNote[];
  isChosen: boolean;
  /** What the answer wants pictures of. They are made after the row is saved. */
  pictures: AskedPicture[];
};

export type RowContext = {
  now: Date;
  /** The phone's time zone. */
  timeZone: string;
  /** The time zone in the answer, which is the one the prompt had. */
  answerZone: string;
  findCategoryId: (name: string) => string | undefined;
  templates: readonly Pick<TemplateSummary, 'id' | 'title' | 'categoryId' | 'durationMinutes'>[];
  /** For an activity without a title. */
  untitled: string;
  wantsPictures: boolean;
  wantsMiniApps: boolean;
  /** Weather, maps, photos and currency. */
  wantsOnline: boolean;
};

const sameText = (a: string, b: string) =>
  a.normalize('NFC').trim().toLowerCase() === b.normalize('NFC').trim().toLowerCase();

/** What an activity in an answer means. Whatever isn't certain becomes a note, not a guess. */
export function toRow(activity: AnswerActivity, key: string, context: RowContext): ScheduleRow {
  const { now, timeZone, answerZone, untitled } = context;
  const { fields } = activity;
  const notes: RowNote[] = [];

  const { template, notes: templateNotes } = findTemplate(fields.template, context);
  notes.push(...templateNotes);
  let content: RowContent;
  let pictures: AskedPicture[] = [];
  if (template) {
    const { id, title, categoryId } = template;
    content = { kind: 'template', id, title, categoryId };
  } else {
    const categoryId = fields.category ? context.findCategoryId(fields.category) : undefined;
    if (fields.category && !categoryId) notes.push({ kind: 'category', name: fields.category });
    const online = takeOnlineParts(activity.text, context.wantsOnline);
    if (online.note) notes.push({ kind: online.note });
    const cleaned = cleanMarkdown(online.text, context.wantsPictures);
    const { hadPictures, isShortened } = cleaned;
    // Last, because nothing in their code may be changed.
    const placed = placeMiniApps(cleaned.markdown, activity.miniApps, context.wantsMiniApps);
    const { markdown } = placed;
    pictures = cleaned.pictures;
    if (hadPictures) notes.push({ kind: 'pictures' });
    if (placed.note) notes.push({ kind: placed.note });
    if (isShortened) notes.push({ kind: 'shortened' });
    const title = shortenTitle(activity.title) || untitled;
    content = { kind: 'own', title, categoryId: categoryId ?? DEFAULT_CATEGORY_ID, markdown };
  }

  const today = dateOf(toWallTime(now, answerZone));
  const { date, weekday } = readDate(fields.date ?? '', today);
  if (date && isOtherWeekday(date, weekday)) notes.push({ kind: 'weekday' });
  if (date && date > shiftDate(today, FAR_DAYS)) notes.push({ kind: 'far' });
  const start = readTime(fields.start ?? '');
  const end = readTime(fields.end ?? '');
  // The answer may leave out how long a template takes, because the template says it.
  const length = fields.end === undefined ? template?.durationMinutes : undefined;
  const hasTime = start !== undefined && (end !== undefined || length != null);
  const missing = date === undefined ? 'date' : hasTime ? undefined : 'time';

  let plan = suggestPlan(length ?? null, now, answerZone, { date: date ?? today, time: start });
  if (end !== undefined && start !== undefined) plan = setEndTime(plan, end);

  const reminder = fields.reminder === undefined ? DEFAULT_REMINDER : readReminder(fields.reminder);
  const isKnown = REMINDER_CHOICES.some((choice) => choice === reminder);
  if (!isKnown) notes.push({ kind: 'reminder' });

  const pattern = fields.repeat ? readRepeat(fields.repeat, date ?? dateOf(plan.start)) : null;
  const until = fields.until ? readDate(fields.until, today).date : null;
  const isRepeatClear = pattern !== undefined && (pattern === null || until !== undefined);
  if (!isRepeatClear) notes.push({ kind: 'repeat' });
  const repeat = isRepeatClear && pattern ? { pattern, endDate: until ?? null } : null;

  return {
    key,
    content,
    choice: {
      // A repeat keeps the clock time of its own zone.
      plan: repeat ? plan : movePlanTo(plan, timeZone),
      reminder: isKnown ? (reminder ?? null) : DEFAULT_REMINDER,
      repeat,
    },
    missing,
    notes,
    isChosen: missing === undefined && !notes.some(({ kind }) => UNSURE.includes(kind)),
    pictures,
  };
}

function findTemplate(
  name: string | undefined,
  { templates }: RowContext,
): { template?: RowContext['templates'][number]; notes: RowNote[] } {
  if (!name || /^none$/i.test(name)) return { notes: [] };
  const [template, ...others] = templates.filter(({ title }) => sameText(title, name));
  if (!template) return { notes: [{ kind: 'noTemplate', name }] };
  // Which one is meant can't be known.
  if (others.length > 0) return { notes: [{ kind: 'manyTemplates', name }] };
  return { template, notes: [] };
}

/** Those that Dayflow didn't put there itself. */
function findPictures(markdown: string, ours: ReadonlySet<string>): (Image | ImageReference)[] {
  const pictures: (Image | ImageReference)[] = [];
  const visit = (node: Nodes) => {
    if (node.type === 'image' && ours.has(photoIdOf(node.url) ?? '')) return;
    if (node.type === 'image' || node.type === 'imageReference') pictures.push(node);
    else if ('children' in node) node.children.forEach(visit);
  };
  visit(parseMarkdown(markdown));
  return pictures;
}

/**
 * What the answer describes gets a place for its picture. Real pictures are taken out, because
 * showing one asks a website for it.
 */
function cleanMarkdown(text: string, wantsPictures: boolean) {
  const isShortened = text.length > MAX_TEXT_LENGTH;
  const lineEnd = text.lastIndexOf('\n', MAX_TEXT_LENGTH);
  const kept = isShortened ? text.slice(0, lineEnd > 0 ? lineEnd : MAX_TEXT_LENGTH) : text;
  const asked = takeAskedPictures(kept, wantsPictures);
  const ours = new Set(asked.pictures.map(({ id }) => id));
  let { markdown } = asked;
  const found = findPictures(markdown, ours);
  for (const { position } of found.reverse()) {
    const [from, to] = [position?.start.offset, position?.end.offset];
    if (from === undefined || to === undefined) continue;
    markdown = `${markdown.slice(0, from)} ${markdown.slice(to)}`;
  }
  // What is left around a picture could be made to form another one.
  if (found.length > 0 && findPictures(markdown, ours).length > 0) {
    markdown = markdown.replace(/!(?=\[)/g, '! ');
  }
  return {
    markdown: markdown.trim(),
    pictures: asked.pictures,
    hadPictures: found.length > 0,
    isShortened,
  };
}

function placeMiniApps(
  text: string,
  miniApps: readonly (MiniApp | undefined)[] = [],
  isWanted: boolean,
): { markdown: string; note?: 'miniApp' | 'miniAppOff' } {
  const [start = '', ...parts] = text.split(MINI_APP_MARK);
  let markdown = start;
  let placed = 0;
  parts.forEach((part, index) => {
    const miniApp = miniApps[index];
    if (miniApp && isWanted && placed < MAX_MINI_APPS) {
      markdown += writeMiniApp(miniApp);
      placed += 1;
    }
    markdown += part;
  });
  if (placed === miniApps.length) return { markdown };
  return { markdown: markdown.trim(), note: isWanted ? 'miniApp' : 'miniAppOff' };
}

/** The words of a text on one line, for example "Warm up · Run 5 km". Tables don't fit on it. */
export const previewOf = (markdown: string): string =>
  parseMarkdown(markdown)
    .children.filter((node) => node.type !== 'table')
    .flatMap((node) => (node.type === 'list' ? node.children : [node]))
    .map((node) => wordsOf(node).replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join(' · ');

/** Rows that are already planned at the same time get a note and aren't chosen. */
export function markDuplicates(
  rows: readonly ScheduleRow[],
  saved: readonly ActivitySummary[],
  now: Date,
): ScheduleRow[] {
  const keyOf = (title: string, start: Date) =>
    `${start.getTime()} ${title.normalize('NFC').trim().toLowerCase()}`;
  const known = new Set(
    saved.flatMap((activity) => {
      const plan = planOf(activity);
      return plan ? [keyOf(activity.title, planMoments(plan).start)] : [];
    }),
  );
  return rows.map((row) => {
    const { start } = planMoments(firstOf(row.choice, now));
    if (row.missing || !known.has(keyOf(row.content.title, start))) return row;
    return { ...row, notes: [...row.notes, { kind: 'duplicate' }], isChosen: false };
  });
}

/** Clock times between which everything lies that these rows could overlap. */
export function rowsRange(rows: readonly ScheduleRow[], now: Date): [from: WallTime, to: WallTime] {
  const dates = rows.map(({ choice }) => checkedDates(firstOf(choice, now), choice.repeat));
  const today = dateOf(toWallTime(now, 'UTC'));
  const first = dates.map(([date]) => date).sort()[0] ?? today;
  const last =
    dates
      .map(([, date]) => date)
      .sort()
      .at(-1) ?? today;
  return searchRange(first, last);
}

export type RowProblem = 'date' | 'time' | PlanError;

/** Why a row can't be saved yet. */
export const findRowProblem = (
  { missing, choice }: ScheduleRow,
  now: Date,
): RowProblem | undefined => missing ?? findPlanProblems(choice, now).error;

/**
 * The titles of what each row overlaps: saved activities, and other chosen rows. Rows that can't
 * be saved yet don't count.
 */
export function findRowOverlaps(
  rows: readonly ScheduleRow[],
  saved: readonly ActivitySummary[],
  now: Date,
): ReadonlyMap<string, string[]> {
  const ready = rows
    .filter((row) => findRowProblem(row, now) === undefined)
    .map((row) => ({
      row,
      plans: checkedPlans(firstOf(row.choice, now), row.choice.repeat),
    }));
  const planned: (Overlapping & { title: string })[] = ready
    .filter(({ row }) => row.isChosen)
    .flatMap(({ row, plans }) =>
      plans.map((plan, index) => ({
        id: `${row.key}/${index}`,
        seriesId: row.key,
        status: 'planned' as const,
        plannedStart: plan.start,
        plannedEnd: plan.end,
        plannedTimeZone: plan.timeZone,
        title: row.content.title,
      })),
    );
  return new Map(
    ready.map(({ row, plans }) => {
      const others = planned.filter(({ seriesId }) => seriesId !== row.key);
      const overlaps = [...findOverlaps(plans, saved), ...findOverlaps(plans, others)];
      return [row.key, overlaps.map(({ activity }) => activity.title)];
    }),
  );
}

/** When the first chosen row starts, to show that day after saving. */
export function firstPlanOf(rows: readonly ScheduleRow[], now: Date) {
  return rows
    .filter(({ isChosen }) => isChosen)
    .map(({ choice }) => firstOf(choice, now))
    .sort((a, b) => planMoments(a).start.getTime() - planMoments(b).start.getTime())[0];
}
