import { toString } from 'mdast-util-to-string';

import type { Activity, OwnContent, Plan } from '@/db/repositories/activity-repository';
import type { Repeat } from '@/db/repositories/occurrences';
import type { Template, TemplateInput } from '@/db/repositories/template-repository';
import { isLong } from '@/features/activities/plan';
import { readDetails, type FrontMatter } from '@/features/markdown/front-matter';
import { parseMarkdown } from '@/features/markdown/parse-markdown';
import { unwrapCodeFence } from '@/features/markdown/unwrap-code-fence';
import { writeTicks } from '@/features/markdown/write-ticks';
import { REMINDER_CHOICES } from '@/features/reminders/reminders';
import { DEFAULT_CATEGORY_ID } from '@/features/templates/template-draft';
import { fromRRule, toRRule } from '@/utils/recurrence';
import { addMinutes, dateOf, isTimeZone, minutesBetween } from '@/utils/wall-time';

import {
  readDayflowFields,
  readFields,
  readOwnFields,
  removeDayflowFields,
  splitBlock,
  writeDetails,
  type DayflowFields,
} from './details-block';

/** Goes up when an older Dayflow would read a file wrongly. */
const FORMAT = 1;
const DAY_MINUTES = 24 * 60;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Something in a file that wasn't clear, for the user to check. */
export type Note =
  { kind: 'details' | 'duration' | 'repeat' | 'time' } | { kind: 'category'; name: string };

export type ImportedTemplate = {
  kind: 'template';
  /** The template it was exported from. */
  id?: string;
  input: TemplateInput;
  notes: Note[];
};

export type ImportedActivity = {
  kind: 'activity';
  content: OwnContent;
  /** Empty if it had no time, or one that can't be read. */
  plan: Plan | null;
  reminder: number | null;
  /** Empty if the file doesn't say it. */
  isAlarm?: boolean;
  repeat: Repeat | null;
  /** Empty if the file doesn't say it. */
  isEvent?: boolean;
  notes: Note[];
};

export type ImportedDocument = ImportedTemplate | ImportedActivity;
export type FindCategoryId = (name: string) => string | undefined;

/** The template as a Markdown file. Its text stays as it is, and only the details are updated. */
export function writeTemplate(
  template: Omit<TemplateInput, 'tags'> & Pick<Template, 'id' | 'tags'>,
) {
  const { id, title, description, categoryId, durationMinutes, tags, markdown } = template;
  const details = { title, description, category: categoryId, durationMinutes, tags };
  return writeDetails(markdown, details, { format: FORMAT, type: 'template', id });
}

const STATUS_WORDS: Record<Activity['status'], string> = {
  planned: 'planned',
  in_progress: 'in progress',
  completed: 'completed',
  skipped: 'skipped',
};

/** An activity as a Markdown file, with its ticks in the text and its plan at the top. */
export function writeActivity(
  activity: Omit<OwnContent, 'markdown'> &
    Pick<
      Activity,
      | 'markdown'
      | 'description'
      | 'durationMinutes'
      | 'status'
      | 'plannedStart'
      | 'plannedEnd'
      | 'plannedTimeZone'
      | 'reminderMinutes'
      | 'isAlarm'
      | 'isEvent'
    >,
  checked: readonly boolean[],
  repeat: Repeat | null,
): string {
  const { title, description, categoryId, durationMinutes, status } = activity;
  const { plannedStart, plannedEnd, plannedTimeZone, reminderMinutes, isAlarm, isEvent } = activity;
  const dayflow: DayflowFields = { format: FORMAT, type: 'activity', status: STATUS_WORDS[status] };
  if (plannedStart && plannedEnd && plannedTimeZone) {
    dayflow.start = plannedStart;
    dayflow.end = plannedEnd;
    dayflow.timezone = plannedTimeZone;
    dayflow.reminder = reminderMinutes ?? 'none';
    if (isAlarm && reminderMinutes !== null) dayflow.alarm = true;
    // Only what an import wouldn't expect, which is that just trips are events.
    const isTrip = isLong({ start: plannedStart, end: plannedEnd });
    if (isEvent !== isTrip) dayflow.event = isEvent;
    if (repeat) {
      dayflow.repeat = toRRule(repeat.pattern);
      if (repeat.endDate) dayflow['repeat-until'] = repeat.endDate;
    }
  }
  const details = { title, description, category: categoryId, durationMinutes };
  return writeDetails(writeTicks(activity.markdown, checked), details, dayflow);
}

/** Reads a Markdown file from Dayflow or from anywhere else. Any text gives a template. */
export function readDocument(
  source: string,
  { fileName, findCategoryId }: { fileName?: string; findCategoryId: FindCategoryId },
): ImportedDocument | { kind: 'newer' } {
  const text = unwrapCodeFence(source);
  const dayflow = readDayflowFields(text);
  if (typeof dayflow?.format === 'number' && dayflow.format > FORMAT) return { kind: 'newer' };

  const { yaml } = splitBlock(text);
  const read = yaml === undefined ? undefined : readDetails(yaml);
  const values: FrontMatter = read?.status === 'ok' ? read.values : {};
  const notes: Note[] = [];
  if (read?.status === 'invalid') notes.push({ kind: 'details' });
  const known = values.category === undefined ? undefined : findCategoryId(values.category);
  if (values.category !== undefined && !known) {
    notes.push({ kind: 'category', name: values.category });
  }
  const categoryId = known ?? DEFAULT_CATEGORY_ID;
  const title = values.title ?? (findHeading(text) || nameWithoutType(fileName));
  const description = values.description ?? '';

  if (dayflow?.type === 'activity') {
    const body = removeDayflowFields(text, { dropDetails: true });
    // An activity without a template has no description of its own.
    const markdown = description ? addAfterBlock(body, `${description}\n\n`) : body;
    const planned = readPlan(dayflow);
    return {
      kind: 'activity',
      content: { title, categoryId, markdown },
      ...planned,
      notes: [...notes, ...planned.notes],
    };
  }

  if (yaml !== undefined && values.durationMinutes === undefined && hasValue(yaml, 'duration')) {
    notes.push({ kind: 'duration' });
  }
  const { id } = dayflow ?? {};
  return {
    kind: 'template',
    ...(typeof id === 'string' && UUID.test(id) ? { id: id.toLowerCase() } : {}),
    input: {
      title,
      description,
      categoryId,
      durationMinutes: values.durationMinutes ?? null,
      tags: cleanTags(values.tags ?? []),
      markdown: removeDayflowFields(text),
    },
    notes,
  };
}

const findHeading = (text: string) => {
  const heading = parseMarkdown(text).children.find((node) => node.type === 'heading');
  return heading ? toString(heading).trim() : '';
};

const nameWithoutType = (fileName = '') => fileName.replace(/\.[a-z0-9]+$/i, '').trim();

const hasValue = (yaml: string, key: string) => {
  const value = readFields(yaml)?.[key];
  return value !== undefined && value !== null && value !== '';
};

const addAfterBlock = (markdown: string, addition: string) => {
  const { yaml, rest } = splitBlock(markdown);
  if (yaml === undefined) return addition + markdown;
  const block = markdown.slice(0, markdown.length - rest.length);
  return `${block}\n\n${addition}${rest.replace(/^(\r?\n)+/, '')}`;
};

/** The editor separates tags with commas, so a tag can't have one. */
const cleanTags = (tags: string[]) =>
  tags
    .flatMap((tag) => tag.split(','))
    .map((tag) => tag.trim().replace(/^#/, ''))
    .filter((tag, index, all) => {
      const isSame = (other: string) => other.toLowerCase() === tag.toLowerCase();
      return tag !== '' && all.findIndex(isSame) === index;
    });

function readPlan(
  dayflow: DayflowFields,
): Pick<ImportedActivity, 'plan' | 'reminder' | 'isAlarm' | 'repeat' | 'isEvent' | 'notes'> {
  const { start, end, timezone: timeZone } = dayflow;
  const none = { plan: null, reminder: null, repeat: null };
  if (start === undefined && end === undefined) return { ...none, notes: [] };
  if (!isWallTime(start) || !isWallTime(end) || !isTimeZone(timeZone)) {
    return { ...none, notes: [{ kind: 'time' }] };
  }
  const length = minutesBetween(start, end);
  if (length <= 0) return { ...none, notes: [{ kind: 'time' }] };

  const reminder = REMINDER_CHOICES.find((minutes) => minutes === dayflow.reminder) ?? null;
  // A repeat is always shorter than a day.
  const repeat =
    length >= DAY_MINUTES && dayflow.repeat !== undefined ? undefined : readRepeat(dayflow);
  return {
    plan: { start, end, timeZone },
    reminder,
    ...(dayflow.alarm === true ? { isAlarm: true } : {}),
    repeat: repeat ?? null,
    ...(typeof dayflow.event === 'boolean' ? { isEvent: dayflow.event } : {}),
    notes: repeat === undefined ? [{ kind: 'repeat' }] : [],
  };
}

/** Null if it doesn't repeat, and nothing if the repeat can't be read. */
function readRepeat(dayflow: DayflowFields): Repeat | null | undefined {
  const { repeat: rule, 'repeat-until': until } = dayflow;
  if (rule === undefined) return null;
  if (typeof rule !== 'string') return undefined;
  if (until !== undefined && !(typeof until === 'string' && isWallTime(`${until}T00:00`))) {
    return undefined;
  }
  try {
    return { pattern: fromRRule(rule), endDate: until === undefined ? null : until };
  } catch {
    return undefined;
  }
}

/** A real date and time, so not 30 February. */
function isWallTime(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return false;
  try {
    return addMinutes(value, 0) === value && dateOf(value) >= '1970-01-01';
  } catch {
    return false;
  }
}

/** The same for two templates with the same content, however their files were written. */
export function contentKey(input: TemplateInput): string {
  const { yaml, rest } = splitBlock(input.markdown);
  return JSON.stringify([
    input.title,
    input.description,
    input.categoryId,
    input.durationMinutes,
    input.tags.map((tag) => tag.toLowerCase()).sort(),
    readOwnFields(yaml),
    // Text editors add or remove these.
    rest.replace(/\r\n/g, '\n').trim(),
  ]);
}
