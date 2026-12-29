import type { ActivitySummary } from '@/db/repositories/activity-repository';

export type DayProgress = { done: number; total: number };

/** How much of Today is completed. What was skipped is neither done nor left. */
export function progressOf(
  left: readonly ActivitySummary[],
  finished: readonly ActivitySummary[],
): DayProgress {
  const done = finished.filter(({ status }) => status === 'completed').length;
  return { done, total: done + left.length };
}
