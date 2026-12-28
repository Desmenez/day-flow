import { randomUUID } from 'expo-crypto';

import { db } from '@/db/client';
import { createActivityRepository, type Activity } from '@/db/repositories/activity-repository';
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

/** Works out which ticks an update would keep, without changing anything. */
export function previewUpdate(activity: Activity, template: Template): MatchedTicks {
  return matchTicks({
    oldTasks: readTasks(activity.markdown),
    oldItems: activityRepository.listItems(activity.id),
    newTasks: readTasks(template.markdown),
    now: new Date(),
  });
}
