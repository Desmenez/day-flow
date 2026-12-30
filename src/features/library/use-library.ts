import { useCallback, useMemo } from 'react';

import type { ActivitySummary } from '@/db/repositories/activity-repository';
import type { TemplateFilter, TemplateSummary } from '@/db/repositories/template-repository';
import { useDatabaseQuery } from '@/db/use-database-query';
import { activityRepository, repeats } from '@/features/activities/activity-store';
import { categoriesOf } from '@/features/templates/category-choice';
import { templateRepository } from '@/features/templates/template-store';
import { useNow } from '@/hooks/use-now';

import { onePerRepeat } from './library';

/** Everything planned or started, with one line for each repeat. Follows the clock. */
export function usePlans({ search = '', categoryId }: TemplateFilter = {}): ActivitySummary[] {
  const now = useNow();
  const plans = useDatabaseQuery(
    useCallback(
      () =>
        onePerRepeat([...activityRepository.listInProgress(), ...repeats.listCurrent(now)], now),
      [now],
    ),
  );
  const matching = useDatabaseQuery(
    useCallback(
      () =>
        activityRepository.listMatching(
          plans.map(({ id }) => id),
          search,
        ),
      [plans, search],
    ),
  );
  return useMemo(
    () =>
      plans.filter(
        (plan) => matching.has(plan.id) && (!categoryId || categoriesOf(plan).includes(categoryId)),
      ),
    [plans, matching, categoryId],
  );
}

export const useTemplates = (filter: TemplateFilter): TemplateSummary[] =>
  useDatabaseQuery(useCallback(() => templateRepository.list(filter), [filter]));

/** The latest first. Only as many as `limit`. */
export const useDone = ({ search, categoryId }: TemplateFilter, limit: number): ActivitySummary[] =>
  useDatabaseQuery(
    useCallback(
      () => activityRepository.listFinished({ search, categoryId, status: 'completed' }, limit),
      [search, categoryId, limit],
    ),
  );
