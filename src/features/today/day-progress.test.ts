import type { ActivitySummary } from '@/db/repositories/activity-repository';

import { progressOf } from './day-progress';

const activities = (...statuses: string[]) =>
  statuses.map((status) => ({ status }) as ActivitySummary);

it('counts what is completed, without what was skipped', () => {
  const left = activities('planned', 'in_progress');
  expect(progressOf(left, activities('completed', 'skipped'))).toEqual({ done: 1, total: 3 });
  expect(progressOf([], activities('skipped'))).toEqual({ done: 0, total: 0 });
});
