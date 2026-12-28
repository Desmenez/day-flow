import { randomUUID } from 'expo-crypto';

import { db } from '@/db/client';
import {
  createActivityRepository,
  type Activity,
  type OwnContent,
  type Plan,
} from '@/db/repositories/activity-repository';
import type { Template } from '@/db/repositories/template-repository';
import { listTasks } from '@/features/markdown/list-tasks';
import { parseMarkdown } from '@/features/markdown/parse-markdown';

import { matchTicks, writtenTicks, type MatchedTicks } from './match-ticks';

export const activityRepository = createActivityRepository(db, { createId: randomUUID });

const readTasks = (markdown: string) => listTasks(parseMarkdown(markdown));

/** Starts an activity with its own copy of the template, and returns its ID. */
export function startActivity(template: Template): string {
  return activityRepository.start(
    template,
    readTasks(template.markdown).map((task) => task.checked),
  );
}

/** Plans an activity with its own copy of the template, and returns its ID. */
export function scheduleActivity(
  template: Template,
  plan: Plan,
  reminderMinutes: number | null,
): string {
  return activityRepository.schedule(
    template,
    readTasks(template.markdown).map((task) => task.checked),
    plan,
    reminderMinutes,
  );
}

/** Plans an activity that the user wrote without a template, and returns its ID. */
export function scheduleOwnActivity(
  content: OwnContent,
  plan: Plan,
  reminderMinutes: number | null,
): string {
  const checked = readTasks(content.markdown).map((task) => task.checked);
  return activityRepository.scheduleOwn(content, checked, plan, reminderMinutes);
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
