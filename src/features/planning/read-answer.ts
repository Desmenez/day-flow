import type { MiniApp } from '@/features/markdown/mini-app';
import { nextLine } from '@/utils/next-line';

import { MINI_APP_MARK, takeMiniApps } from './take-mini-apps';

/** A week of activities with steps is about 5 KB, and a mini app up to 20 KB. */
export const MAX_ANSWER_LENGTH = 500_000;
export const MAX_ACTIVITIES = 50;

/** The first line of the format. A higher number is one that this version can't read. */
export const START_LINE = 'dayflow: schedule 1';
export const END_LINE = 'end of schedule';
/** Only in the prompt, to notice when it is pasted instead of the answer. */
export const PROMPT_LINE = 'Turn this into activities for my planner app, Dayflow.';

const FIELDS = [
  'date',
  'start',
  'end',
  'category',
  'reminder',
  'repeat',
  'until',
  'template',
] as const;
export type Field = (typeof FIELDS)[number];

/** One activity as the assistant wrote it. */
export type AnswerActivity = {
  title: string;
  fields: Partial<Record<Field, string>>;
  /** Everything below the fields, as Markdown. `MINI_APP_MARK` stands where a mini app was. */
  text: string;
  /** In the order of their marks. One is `undefined` if it couldn't be used. */
  miniApps?: (MiniApp | undefined)[];
};

export type AnswerProblem = 'empty' | 'tooBig' | 'prompt' | 'nothing' | 'newer';

export type Answer =
  | { problem: AnswerProblem }
  | {
      problem?: undefined;
      activities: AnswerActivity[];
      timeZone?: string;
      /** The end is missing, so activities may be too. */
      isCutOff: boolean;
      /** Activities above the limit, which are left out. */
      leftOut: number;
    };

const START = /^\W*dayflow\s*:\s*schedule\s*(\d+)\W*$/i;
const ZONE = /^\W*time\s?zone\s*:\s*([\w/+-]+)/i;
const END = /^\W*end of schedule\W*$/i;
const FIELD = /^\s*(?:[-*•]\s+)?[*_`]*([a-z]+)[*_`]*\s*:(.*)$/i;
const FENCE = /^\s*(`{3,}|~{3,})/;
const HEADING = /^\s{0,3}(#{1,4})\s+(.*?)\s*#*\s*$/;

/** A longer line is always text. Checking it against the patterns could take very long. */
const MAX_LINE_LENGTH = 500;
const match = (pattern: RegExp, line = '') =>
  line.length > MAX_LINE_LENGTH ? null : pattern.exec(line);
const isLike = (pattern: RegExp, line?: string) => match(pattern, line) !== null;

/**
 * Finds the activities in what the user pasted. Text and code blocks around them are ignored.
 * With several answers, such as a whole conversation, the last one is used.
 */
export function readAnswer(pasted: string): Answer {
  if (pasted.length > MAX_ANSWER_LENGTH) return { problem: 'tooBig' };
  const lines = pasted
    // Invisible characters that chat apps add, and the one that marks a mini app.
    .replace(/[\u200B\u2060\uFEFF\uE000]/g, '')
    .replace(/\u00A0/g, ' ')
    .split(/\r\n|\r|\n/);
  if (lines.every((line) => !line.trim())) return { problem: 'empty' };

  const start = lines.findLastIndex((line) => isLike(START, line));
  const promptAt = lines.findLastIndex((line) => line.includes(PROMPT_LINE));
  if (promptAt !== -1) {
    const answersAfter = lines.filter((line, index) => index > promptAt && isLike(START, line));
    // The prompt has the format in it once.
    if (answersAfter.length < 2) return { problem: 'prompt' };
  }
  if (start !== -1 && Number(match(START, lines[start])?.[1]) > 1) return { problem: 'newer' };

  const written = lines.slice(start + 1);
  const answer = start === -1 ? written : markPlainTitles(written);
  const { lines: rest, miniApps } = takeMiniApps(
    answer,
    (index) => isLike(END, answer[index]) || startsActivity(answer, index),
  );
  const end = rest.findIndex((line) => isLike(END, line));
  const first = rest.findIndex((_line, index) => startsActivity(rest, index));
  // After the first activity, a code block can only end.
  const closing = rest.findIndex(
    (line, index) => first !== -1 && index > first && isLike(FENCE, line),
  );
  const body = end !== -1 ? rest.slice(0, end) : closing !== -1 ? rest.slice(0, closing) : rest;
  const found = splitActivities(
    body.filter((line) => !isLike(FENCE, line)),
    start !== -1,
  );

  const isCutOff = end === -1 && closing === -1;
  const last = found.activities.at(-1);
  // Its title or time is where the answer stopped.
  if (isCutOff && last && !(last.fields.date && last.fields.start && last.fields.end)) {
    found.activities.pop();
  }
  if (found.activities.length === 0) return { problem: 'nothing' };
  return {
    activities: found.activities
      .slice(0, MAX_ACTIVITIES)
      .map((activity) => withMiniApps(activity, miniApps)),
    timeZone: found.timeZone,
    isCutOff,
    leftOut: Math.max(0, found.activities.length - MAX_ACTIVITIES),
  };
}

const NUMBERED_MARK = new RegExp(`${MINI_APP_MARK}(\\d+)${MINI_APP_MARK}`, 'g');

function withMiniApps(activity: AnswerActivity, all: (MiniApp | undefined)[]): AnswerActivity {
  const miniApps: (MiniApp | undefined)[] = [];
  const text = activity.text.replace(NUMBERED_MARK, (_mark, number: string) => {
    miniApps.push(all[Number(number)]);
    return MINI_APP_MARK;
  });
  return miniApps.length > 0 ? { ...activity, text, miniApps } : activity;
}

function splitActivities(lines: string[], hasStart: boolean) {
  const activities: AnswerActivity[] = [];
  let timeZone: string | undefined;
  let textLines: string[] = [];
  let isInFields = false;
  /** Of the headings that start an activity. Smaller ones are parts of its text. */
  let level: number | undefined;
  const finish = () => {
    const last = activities.at(-1);
    if (last) last.text = trimText(textLines);
    textLines = [];
  };

  lines.forEach((line, index) => {
    const heading = match(HEADING, line);
    if (heading) {
      // Without the first line, this could be any text with headings.
      const depth = heading[1]?.length ?? 0;
      const isPart = level !== undefined && depth > level;
      if (!isPart && (startsActivity(lines, index) || (hasStart && depth === 2))) {
        level ??= depth;
        finish();
        activities.push({ title: cleanValue(heading[2] ?? ''), fields: {}, text: '' });
        isInFields = true;
        return;
      }
    }
    const current = activities.at(-1);
    if (!current) {
      timeZone ??= match(ZONE, line)?.[1];
      return;
    }
    const field = isInFields ? readField(line) : undefined;
    if (field && current.fields[field.name] === undefined) {
      current.fields[field.name] = field.value;
      return;
    }
    if (line.trim()) isInFields = false;
    textLines.push(line);
  });
  finish();
  return { activities, timeZone };
}

/**
 * Copying an answer can lose the "## " of its titles. Then a line with a date and a start right
 * below it is a title. If any title still has its mark, nothing is changed.
 */
function markPlainTitles(lines: string[]): string[] {
  const hasMarks = lines.some(
    (line, index) => match(HEADING, line)?.[1]?.length === 2 || startsActivity(lines, index),
  );
  if (hasMarks) return lines;
  return lines.map((line, index) => (isPlainTitle(lines, index) ? `## ${line.trim()}` : line));
}

function isPlainTitle(lines: string[], index: number): boolean {
  const line = lines[index] ?? '';
  if (line.length > MAX_LINE_LENGTH || !/\p{L}/u.test(line)) return false;
  // In the code of a mini app, "date:" can be part of an object.
  if (/[{([,;]\s*$/.test(line)) return false;
  if ([HEADING, ZONE, FENCE].some((pattern) => isLike(pattern, line)) || readField(line)) {
    return false;
  }
  const dateAt = lines.findIndex((next, at) => at > index && next.trim() !== '');
  const [date, start] = [lines[dateAt], lines[dateAt + 1]].map((next) => readField(next ?? ''));
  return date?.name === 'date' && start?.name === 'start';
}

/** Whether this is a heading with fields right below it. */
function startsActivity(lines: string[], index: number): boolean {
  if (!isLike(HEADING, lines[index])) return false;
  const next = nextLine(lines, index);
  return next !== undefined && readField(next) !== undefined;
}

/** For example "date: 2026-12-30 Wed" or "- **Start:** 06:30". */
function readField(line: string): { name: Field; value: string } | undefined {
  const found = match(FIELD, line);
  const name = FIELDS.find((field) => field === found?.[1]?.toLowerCase());
  return name && { name, value: cleanValue(found?.[2] ?? '') };
}

/** Without bold, code marks or quotes around it. */
const cleanValue = (value: string) =>
  value
    .trim()
    .replace(/^[*_`"“]+|[*_`"”]+$/g, '')
    .trim();

const trimText = (lines: string[]) => {
  const isNothing = (line: string | undefined) =>
    line !== undefined && /^(-{3,})?$/.test(line.trim());
  let [from, to] = [0, lines.length];
  while (from < to && isNothing(lines[from])) from += 1;
  while (to > from && isNothing(lines[to - 1])) to -= 1;
  return lines.slice(from, to).join('\n');
};
