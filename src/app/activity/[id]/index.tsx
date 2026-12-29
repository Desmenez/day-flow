import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useCallback, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { IconButton } from '@/components/ui/icon-button';
import { Text } from '@/components/ui/text';
import { isOwn } from '@/db/repositories/activity-repository';
import { occurrenceId, planOn } from '@/db/repositories/occurrences';
import { useDatabaseQuery } from '@/db/use-database-query';
import { ActivityControls } from '@/features/activities/activity-controls';
import { activityRepository, repeats } from '@/features/activities/activity-store';
import { PlannedTime } from '@/features/activities/planned-time';
import {
  deleteScopes,
  editScopes,
  repeatOf,
  type ScopeChoice,
} from '@/features/activities/repeats';
import { ScopeDialog } from '@/features/activities/scope-dialog';
import { UpdateNotice } from '@/features/activities/update-notice';
import { activityFile } from '@/features/files/create-files';
import { ExportDialog } from '@/features/files/export-dialog';
import { MarkdownView } from '@/features/markdown/markdown-view';
import { splitCover } from '@/features/markdown/photo-text';
import { PlanScrollView } from '@/features/markdown/plan-scroll-view';
import { TaskStateContext } from '@/features/markdown/task-state';
import { EntriesOwnerContext } from '@/features/mini-apps/entry-store';
import { OnlineContext } from '@/features/online/online-context';
import { Cover } from '@/features/photos/cover';
import { settingsRepository } from '@/features/settings/settings-store';
import { ContentHeader } from '@/features/templates/content-header';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';
import { dateOf } from '@/utils/wall-time';

export default function ActivityScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const headerHeight = useHeaderHeight();
  const { id } = useLocalSearchParams<{ id: string }>();
  const activity = useDatabaseQuery(useCallback(() => activityRepository.get(id), [id]));
  const { cover, text } = useMemo(() => splitCover(activity?.markdown ?? ''), [activity?.markdown]);
  const items = useDatabaseQuery(useCallback(() => activityRepository.listItems(id), [id]));
  const [isDeleted, setIsDeleted] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  /** The question which dates of a repeat to change. */
  const [question, setQuestion] = useState<{
    action: 'change' | 'delete';
    choices: ScopeChoice[];
    onChoose: (choice: ScopeChoice) => void;
  }>();

  const isInProgress = activity?.status === 'in_progress';
  // Kept the same between ticks, so checkboxes that didn't change aren't drawn again.
  const toggle = useCallback(
    (position: number) => {
      attempt(t, () => {
        const completeWhenAllChecked = settingsRepository.getCompleteWhenAllChecked();
        activityRepository.toggleItem(id, position, { completeWhenAllChecked });
      });
    },
    [id, t],
  );
  const clear = useCallback(
    (positions: readonly number[]) => {
      attempt(t, () => activityRepository.clearItems(id, positions));
    },
    [id, t],
  );
  const taskState = useMemo(
    () => ({
      checked: items.map((item) => item.checkedAt !== null),
      onToggle: isInProgress ? toggle : undefined,
      onClear: isInProgress ? clear : undefined,
    }),
    [items, isInProgress, toggle, clear],
  );

  const plannedStart = activity?.plannedStart;
  const online = useMemo(
    () => ({ date: plannedStart ? dateOf(plannedStart) : undefined }),
    [plannedStart],
  );

  if (!activity) {
    // While leaving after a delete, a "not found" message would only be confusing.
    if (isDeleted) return <View className="flex-1 bg-canvas" />;
    return (
      <View className="flex-1 bg-canvas">
        <EmptyState
          icon="help-circle-outline"
          title={t('activity.missing.title')}
          body={t('activity.missing.body')}
        />
      </View>
    );
  }

  const { title, status, templateId, seriesId } = activity;
  const isEditable = isOwn(activity) && (status === 'planned' || isInProgress);
  const deleteBody =
    isOwn(activity) || (status !== 'planned' && !templateId)
      ? 'activity.delete.own'
      : status !== 'planned'
        ? 'activity.delete.body'
        : templateId
          ? 'activity.delete.plannedBody'
          : 'activity.delete.plannedLastCopy';
  const remove = (choice?: ScopeChoice) => {
    const isDone = attempt(t, () =>
      seriesId && choice && choice.scope !== 'one'
        ? activityRepository.deleteSeriesFrom(seriesId, choice.from, id)
        : activityRepository.delete(id),
    );
    if (!isDone) return;
    setIsDeleted(true);
    router.back();
  };
  const next = () => (seriesId ? repeats.findNext(seriesId, new Date()) : undefined);

  /** Opens a screen for this activity, or for a repeat from the chosen date on. */
  const change = (pathname: '/activity/[id]/time' | '/activity/[id]/edit') => {
    const choices = editScopes(activity, next(), new Date());
    const open = ({ scope, from }: ScopeChoice) =>
      router.push(
        seriesId && scope !== 'one'
          ? { pathname, params: { id: occurrenceId(seriesId, from), repeat: '1', opened: id } }
          : { pathname, params: { id } },
      );
    if (choices.length > 1) setQuestion({ action: 'change', choices, onChoose: open });
    else router.push({ pathname, params: { id } });
  };

  const createFile = () => {
    const repeat = repeatOf(activityRepository.listParts(), activity);
    if (!repeat || !activity.occurrenceDate) {
      return activityFile(activity, taskState.checked, null);
    }
    // The usual time, also if only this date was moved, and only the pattern this date has.
    const plan = planOn(repeat.part, activity.occurrenceDate);
    const usual = {
      ...activity,
      plannedStart: plan.start,
      plannedEnd: plan.end,
      plannedTimeZone: plan.timeZone,
      reminderMinutes: repeat.part.reminderMinutes,
    };
    return activityFile(usual, taskState.checked, {
      pattern: repeat.pattern,
      endDate: repeat.patternEnd,
    });
  };

  const confirmDelete = () => {
    const parts = seriesId ? activityRepository.listParts() : [];
    const choices = deleteScopes(activity, next(), parts, new Date());
    if (choices.length > 1) {
      setQuestion({ action: 'delete', choices, onChoose: remove });
      return;
    }
    Alert.alert(
      t('activity.delete.title'),
      t(deleteBody, { title }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('activity.delete'),
          style: 'destructive',
          onPress: () => remove(),
        },
      ],
      { cancelable: true },
    );
  };

  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
      className="flex-1 bg-canvas"
    >
      <Stack.Screen
        options={{
          headerRight: () => (
            <View className="flex-row">
              {isEditable ? (
                <IconButton
                  icon="create-outline"
                  label={t('own.edit')}
                  onPress={() => change('/activity/[id]/edit')}
                />
              ) : null}
              <IconButton
                icon="share-social-outline"
                label={t('export.title')}
                onPress={() => setIsExporting(true)}
              />
              <IconButton
                icon="trash-outline"
                label={t('activity.delete')}
                onPress={confirmDelete}
              />
            </View>
          ),
        }}
      />
      <PlanScrollView contentContainerClassName="px-gutter pb-8">
        <ContentHeader content={activity} cover={cover ? <Cover photo={cover} /> : undefined} />
        <PlannedTime activity={activity} onChange={() => change('/activity/[id]/time')} />
        <UpdateNotice activity={activity} />
        {text.trim() ? (
          <OnlineContext value={online}>
            <EntriesOwnerContext value={id}>
              <TaskStateContext value={taskState}>
                <MarkdownView source={text} title={activity.title} />
              </TaskStateContext>
            </EntriesOwnerContext>
          </OnlineContext>
        ) : cover ? null : (
          <Text tone="muted">{t('activity.noContent')}</Text>
        )}
      </PlanScrollView>
      <ActivityControls activity={activity} checked={taskState.checked} />
      {isExporting ? (
        <ExportDialog
          request={{
            body: t('export.activity.body', { title }),
            markdown: activity.markdown,
            createFile,
          }}
          onClose={() => setIsExporting(false)}
        />
      ) : null}
      {question ? (
        <ScopeDialog activity={activity} {...question} onClose={() => setQuestion(undefined)} />
      ) : null}
    </KeyboardAvoidingView>
  );
}
