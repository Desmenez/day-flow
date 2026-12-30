import { randomUUID } from 'expo-crypto';

import { db } from '@/db/client';
import {
  createActivityRepository,
  type Activity,
  type OwnContent,
} from '@/db/repositories/activity-repository';
import type { Template } from '@/db/repositories/template-repository';
import { runInTransaction } from '@/db/transaction';
import { listTasks } from '@/features/markdown/list-tasks';
import { parseMarkdown } from '@/features/markdown/parse-markdown';

import { changeOwnIn, changeTimeIn, type OwnChanges } from './change-own';
import { matchTicks, type MatchedTicks } from './match-ticks';
import { isEventChoice, type PlanChoice, type PlanTarget } from './plan';
import { createRepeatReader } from './repeats';
import { unticked } from './reuse';

export const readTasks = (markdown: string) => listTasks(parseMarkdown(markdown));

const dependencies = {
  createId: randomUUID,
  readChecks: (markdown: string) => readTasks(markdown).map((task) => task.checked),
};

export const activityRepository = createActivityRepository(db, dependencies);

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
  const { plan, reminder, repeat, isAlarm } = choice;
  return activityRepository.schedule(
    template,
    readTasks(template.markdown).map((task) => task.checked),
    plan,
    reminder,
    repeat,
    isEventChoice(choice),
    isAlarm,
  );
}

/** The same for one that the user wrote without a template. */
export function scheduleOwnActivity(content: OwnContent, choice: PlanChoice): string {
  const { plan, reminder, repeat, isAlarm } = choice;
  const isEvent = isEventChoice(choice);
  const checked = readTasks(content.markdown).map((task) => task.checked);
  return activityRepository.scheduleOwn(content, checked, plan, reminder, repeat, isEvent, isAlarm);
}

/** Plans the same activity once more, with nothing ticked. Returns the ID of the new one. */
export function copyActivity(activity: Activity, choice: PlanChoice): string {
  const { plan, reminder, repeat, isAlarm } = choice;
  return activityRepository.scheduleCopy(
    activity.id,
    unticked(activity),
    plan,
    reminder,
    repeat,
    isEventChoice(choice),
    isAlarm,
  );
}

/** Changes the time of an activity or a repeat. Returns the ID of what it now is. */
export const changeTime = (id: string, target: PlanTarget, choice: PlanChoice): string =>
  changeTimeIn(activityRepository, id, target, choice);

/** Changes an activity the user wrote: either all is saved or nothing. Returns its ID. */
export const changeOwnActivity = (
  activity: Activity,
  target: PlanTarget,
  changes: OwnChanges,
): string =>
  runInTransaction(db, (tx) =>
    changeOwnIn(createActivityRepository(tx, dependencies), activity, target, changes),
  );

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
