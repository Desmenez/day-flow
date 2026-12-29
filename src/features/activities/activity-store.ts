import { randomUUID } from 'expo-crypto';

import { db } from '@/db/client';
import {
  createActivityRepository,
  type Activity,
  type OwnContent,
} from '@/db/repositories/activity-repository';
import { occurrenceId, readOccurrenceId } from '@/db/repositories/occurrences';
import type { Template } from '@/db/repositories/template-repository';
import { listTasks } from '@/features/markdown/list-tasks';
import { parseMarkdown } from '@/features/markdown/parse-markdown';
import { dateOf } from '@/utils/wall-time';

import { matchTicks, writtenTicks, type MatchedTicks } from './match-ticks';
import { isEventChoice, type PlanChoice, type PlanTarget } from './plan';
import { createRepeatReader } from './repeats';

export const readTasks = (markdown: string) => listTasks(parseMarkdown(markdown));

export const activityRepository = createActivityRepository(db, {
  createId: randomUUID,
  readChecks: (markdown) => readTasks(markdown).map((task) => task.checked),
});

/** Reads activities together with the dates of repeats. */
export const repeats = createRepeatReader(activityRepository);

/** Starts an activity with its own copy of the template, and returns its ID. */
export function startActivity(template: Template): string {
  return activityRepository.start(
    template,
    readTasks(template.markdown).map((task) => task.checked),
  );
}

/** Plans an activity or a repeat with its own copy of the template, and returns its first ID. */
export function scheduleActivity(template: Template, choice: PlanChoice): string {
  const { plan, reminder, repeat } = choice;
  return activityRepository.schedule(
    template,
    readTasks(template.markdown).map((task) => task.checked),
    plan,
    reminder,
    repeat,
    isEventChoice(choice),
  );
}

/** The same for one that the user wrote without a template. */
export function scheduleOwnActivity(content: OwnContent, choice: PlanChoice): string {
  const { plan, reminder, repeat } = choice;
  const isEvent = isEventChoice(choice);
  const checked = readTasks(content.markdown).map((task) => task.checked);
  return activityRepository.scheduleOwn(content, checked, plan, reminder, repeat, isEvent);
}

/**
 * Changes the time, reminder, pattern and kind of an activity, one date of a repeat, or a repeat from
 * this date on. Returns the ID of what it now is.
 */
export function changeTime(id: string, target: PlanTarget, choice: PlanChoice): string {
  const { plan, reminder, repeat } = choice;
  const isEvent = isEventChoice(choice);
  if (target === 'activity' && repeat) {
    return activityRepository.startRepeating(id, plan, reminder, repeat, isEvent);
  }
  if (target !== 'repeat') {
    activityRepository.changePlan(id, plan, reminder, isEvent);
    return id;
  }
  if (!repeat) {
    activityRepository.stopRepeating(id, plan, reminder, isEvent);
    return id;
  }
  const key = readOccurrenceId(id);
  if (!key) throw new Error('This activity does not repeat');
  activityRepository.changeSeriesPlan(key.seriesId, key.date, plan, reminder, repeat, isEvent);
  return occurrenceId(key.seriesId, dateOf(plan.start));
}

/** Changes the text of an activity the user wrote, with the ticks as the editor shows them. */
export function changeOwnActivity(activity: Activity, content: OwnContent): void {
  const items = writtenTicks({
    oldTasks: readTasks(activity.markdown),
    oldItems: activityRepository.listItems(activity.id),
    newTasks: readTasks(content.markdown),
    now: new Date(),
  });
  activityRepository.changeOwn(activity.id, content, items);
}

/** Works out which ticks an update would keep, without changing anything. */
export function previewUpdate(activity: Activity, template: Template): MatchedTicks {
  if (activity.status === 'planned') {
    // The user can't have ticked anything yet, so the template's own ticks are used.
    const checkedAt = new Date();
    const tasks = readTasks(template.markdown);
    return { items: tasks.map((t) => ({ checkedAt: t.checked ? checkedAt : null })), lostTicks: 0 };
  }
  return matchTicks({
    oldTasks: readTasks(activity.markdown),
    oldItems: activityRepository.listItems(activity.id),
    newTasks: readTasks(template.markdown),
    now: new Date(),
  });
}
