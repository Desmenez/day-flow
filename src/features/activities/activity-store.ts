import { randomUUID } from 'expo-crypto';

import { db } from '@/db/client';
import {
  createActivityRepository,
  type Activity,
  type Plan,
} from '@/db/repositories/activity-repository';
import type { Template } from '@/db/repositories/template-repository';
import { listTasks } from '@/features/markdown/list-tasks';
import { parseMarkdown } from '@/features/markdown/parse-markdown';

import { matchTicks, type MatchedTicks } from './match-ticks';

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
