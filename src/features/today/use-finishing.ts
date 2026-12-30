import { useEffect, useState } from 'react';

import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { activityRepository } from '@/features/activities/activity-store';
import type { SlideActions } from '@/features/activities/slide-row';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';
import { createKeptSwitch } from '@/utils/kept-switch';

const UNDO_MS = 6000;

/** Shown until the user has slid a row for the first time. */
const hint = createKeptSwitch('slow-slide-hint');
export const useShowsSlideHint = hint.useIsOn;

export type JustFinished = { id: string; title: string; status: 'completed' | 'skipped' };

export type Finishing = {
  /** What was finished last, for a few seconds. */
  last?: JustFinished;
  undo: () => void;
  /** What sliding a row does. What isn't due yet can only be skipped. */
  actionsFor: (activity: ActivitySummary, options?: { canDone: boolean }) => SlideActions;
};

/** Completes or skips activities from their rows, and can undo the last one. */
export function useFinishing(): Finishing {
  const { t } = useI18n();
  const [last, setLast] = useState<JustFinished>();

  useEffect(() => {
    if (!last) return;
    const timer = setTimeout(() => setLast(undefined), UNDO_MS);
    return () => clearTimeout(timer);
  }, [last]);

  const finish = ({ id, title }: ActivitySummary, status: JustFinished['status']): boolean => {
    const isSaved = attempt(t, () =>
      status === 'completed' ? activityRepository.completeNow(id) : activityRepository.skip(id),
    );
    if (isSaved) {
      setLast({ id, title, status });
      hint.set(false);
    }
    return isSaved;
  };

  return {
    last,
    undo: () => {
      if (last && attempt(t, () => activityRepository.reopen(last.id))) setLast(undefined);
    },
    actionsFor: (activity, { canDone } = { canDone: true }) => ({
      onDone: canDone ? () => finish(activity, 'completed') : undefined,
      onSkip: () => finish(activity, 'skipped'),
    }),
  };
}
