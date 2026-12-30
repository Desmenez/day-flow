import { isOwn, type Activity } from '@/db/repositories/activity-repository';
import type { TemplateInput } from '@/db/repositories/template-repository';
import { MAX_DURATION_MINUTES } from '@/features/markdown/front-matter';
import { listTasks } from '@/features/markdown/list-tasks';
import { parseMarkdown } from '@/features/markdown/parse-markdown';
import { addCover, splitCover } from '@/features/markdown/photo-text';
import { writeTicks } from '@/features/markdown/write-ticks';

import { dateOf, shiftDate, toWallTime } from '@/utils/wall-time';

import { lengthOf, movePlanTo, planOf, setDate, suggestPlan } from './plan';

/** Using an activity again. Without React or the app's database. */

type Content = Pick<Activity, 'templateRevision' | 'markdown'>;

/**
 * The text of an activity with nothing ticked. A copy of a template keeps it exactly, because
 * its ticks aren't in it.
 */
export function unticked(activity: Content): string {
  if (!isOwn(activity)) return activity.markdown;
  const count = listTasks(parseMarkdown(activity.markdown)).length;
  return writeTicks(activity.markdown, Array<boolean>(count).fill(false));
}

/** Whether two activities have the same text, whatever is ticked in it. */
export function hasSameText(one: Activity, other: Activity): boolean {
  const keys = ['title', 'description', 'categoryId', 'moreCategories'] as const;
  const origin = ['templateId', 'templateRevision'] as const;
  const isSame = [...keys, ...origin].every((key) => one[key] === other[key]);
  return isSame && unticked(one) === unticked(other);
}

/** An activity as a template, with the time it takes if that says something. */
export function toTemplate(activity: Activity): TemplateInput {
  const { title, description, categoryId, moreCategories } = activity;
  const plan = planOf(activity);
  const minutes = activity.durationMinutes ?? (plan ? lengthOf(plan) : null);
  const isValid = minutes !== null && minutes >= 1 && minutes <= MAX_DURATION_MINUTES;
  return {
    title,
    description,
    categoryId,
    moreCategories,
    durationMinutes: isValid ? minutes : null,
    tags: [],
    markdown: unticked(activity),
  };
}

/** When to do it again: tomorrow at the same time, for as long as before. */
export function suggestCopy(activity: Activity, now: Date, timeZone: string) {
  const plan = planOf(activity);
  if (!plan) return suggestPlan(activity.durationMinutes, now, timeZone);
  return setDate(movePlanTo(plan, timeZone), shiftDate(dateOf(toWallTime(now, timeZone)), 1));
}

/**
 * The text to edit. A copy of a template has a description apart from its text, which the editor
 * doesn't show. It becomes the first words, so that it isn't lost.
 */
export function withDescription(description: string, markdown: string): string {
  if (!description.trim()) return markdown;
  const { cover, text } = splitCover(markdown);
  const whole = text.trim() ? `${description.trim()}\n\n${text}` : description.trim();
  return cover ? addCover(whole, cover) : whole;
}
