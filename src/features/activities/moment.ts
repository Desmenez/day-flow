import type { Activity } from '@/db/repositories/activity-repository';

export type Moment = 'started' | 'completed';

/** The change that deserves to be shown, if any. Reopening or skipping doesn't. */
export function momentOf(
  before: Activity['status'],
  after: Activity['status'],
): Moment | undefined {
  if (before === 'planned' && after === 'in_progress') return 'started';
  if (before !== 'completed' && after === 'completed') return 'completed';
  return undefined;
}
