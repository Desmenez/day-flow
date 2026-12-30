import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Alert } from 'react-native';

import { isOwn, type Activity } from '@/db/repositories/activity-repository';
import { occurrenceId, planOn } from '@/db/repositories/occurrences';
import { activityFile } from '@/features/files/create-files';
import { ExportDialog } from '@/features/files/export-dialog';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';

import { activityRepository, repeats } from './activity-store';
import { deleteScopes, editedFrom, repeatOf, type ScopeChoice } from './repeats';
import { hasSameText } from './reuse';
import { ScopeDialog } from './scope-dialog';

type Options = {
  /** Runs after the activity was deleted. */
  onDeleted?: () => void;
  /** The Library stays where it is after a change, also if the date that was opened is gone. */
  from?: 'library';
};

export type ActivityActions = {
  /** Whether its text can still change. Finished ones never do. */
  isEditable: boolean;
  edit: () => void;
  changeTime: () => void;
  remove: () => void;
  share: () => void;
  /** The question that is open, if any. Put it on the screen. */
  dialog: ReactNode;
};

/** What can be done with an activity, with the question about which dates to delete. */
export function useActivityActions(
  activity: Activity | undefined,
  { onDeleted, from }: Options = {},
): ActivityActions {
  const { t } = useI18n();
  const router = useRouter();
  const [isExporting, setIsExporting] = useState(false);
  /** The dates to choose from before deleting. */
  const [deletable, setDeletable] = useState<ScopeChoice[]>();

  const isEditable = activity?.status === 'planned' || activity?.status === 'in_progress';
  const nothing = () => undefined;
  if (!activity) {
    return {
      isEditable,
      edit: nothing,
      changeTime: nothing,
      remove: nothing,
      share: nothing,
      dialog: null,
    };
  }

  const { id, title, status, templateId, seriesId } = activity;
  const next = () => (seriesId ? repeats.findNext(seriesId, new Date()) : undefined);

  /** Opens a screen for this activity and, if it repeats, for all dates to come. */
  const change = (pathname: '/activity/[id]/time' | '/activity/[id]/edit') => {
    const parts = seriesId ? activityRepository.listParts() : [];
    const date = editedFrom(activity, next(), parts, new Date());
    if (!seriesId || !date) {
      router.push({ pathname, params: { id, from } });
    } else if (activity.hasRow) {
      // It was started. Its text is for the others too, unless it was already different.
      const other = activityRepository.get(occurrenceId(seriesId, next()?.occurrenceDate ?? date));
      const alsoFrom = other && hasSameText(activity, other) ? date : undefined;
      router.push({ pathname, params: { id, alsoFrom, from } });
    } else {
      const params = { id: occurrenceId(seriesId, date), repeat: '1', opened: id, from };
      router.push({ pathname, params });
    }
  };

  const deleteBody =
    isOwn(activity) || (status !== 'planned' && !templateId)
      ? 'activity.delete.own'
      : status !== 'planned'
        ? 'activity.delete.body'
        : templateId
          ? 'activity.delete.plannedBody'
          : 'activity.delete.plannedLastCopy';
  const deleteDates = (choice?: ScopeChoice) => {
    const isDone = attempt(t, () =>
      seriesId && choice && choice.scope !== 'one'
        ? activityRepository.deleteSeriesFrom(seriesId, choice.from, id)
        : activityRepository.delete(id),
    );
    if (isDone) onDeleted?.();
  };
  const remove = () => {
    const parts = seriesId ? activityRepository.listParts() : [];
    const choices = deleteScopes(activity, next(), parts, new Date());
    if (choices.length > 1) {
      setDeletable(choices);
      return;
    }
    Alert.alert(
      t('activity.delete.title'),
      t(deleteBody, { title }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('activity.delete'), style: 'destructive', onPress: () => deleteDates() },
      ],
      { cancelable: true },
    );
  };

  const createFile = () => {
    const checked = activityRepository.listItems(id).map((item) => item.checkedAt !== null);
    const repeat = repeatOf(activityRepository.listParts(), activity);
    if (!repeat || !activity.occurrenceDate) return activityFile(activity, checked, null);
    // The usual time, also if only this date was moved, and only the pattern this date has.
    const plan = planOn(repeat.part, activity.occurrenceDate);
    const usual = {
      ...activity,
      plannedStart: plan.start,
      plannedEnd: plan.end,
      plannedTimeZone: plan.timeZone,
      reminderMinutes: repeat.part.reminderMinutes,
      isAlarm: repeat.part.isAlarm,
    };
    return activityFile(usual, checked, { pattern: repeat.pattern, endDate: repeat.patternEnd });
  };

  const dialog = isExporting ? (
    <ExportDialog
      request={{
        body: t('export.activity.body', { title }),
        markdown: activity.markdown,
        createFile,
      }}
      onClose={() => setIsExporting(false)}
    />
  ) : deletable ? (
    <ScopeDialog
      activity={activity}
      choices={deletable}
      onChoose={deleteDates}
      onClose={() => setDeletable(undefined)}
    />
  ) : null;

  return {
    isEditable,
    edit: () => change('/activity/[id]/edit'),
    changeTime: () => change('/activity/[id]/time'),
    remove,
    share: () => setIsExporting(true),
    dialog,
  };
}
