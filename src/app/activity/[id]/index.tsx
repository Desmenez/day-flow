import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState, type ComponentProps } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { Text } from '@/components/ui/text';
import { isOwn } from '@/db/repositories/activity-repository';
import { occurrenceId } from '@/db/repositories/occurrences';
import { useDatabaseQuery } from '@/db/use-database-query';
import { ActivityControls } from '@/features/activities/activity-controls';
import { activityRepository, repeats } from '@/features/activities/activity-store';
import { PlannedTime } from '@/features/activities/planned-time';
import { deleteScopes, editScopes, type ScopeChoice } from '@/features/activities/repeats';
import { ScopeDialog } from '@/features/activities/scope-dialog';
import { UpdateNotice } from '@/features/activities/update-notice';
import { MarkdownView } from '@/features/markdown/markdown-view';
import { TaskStateContext } from '@/features/markdown/task-state';
import { settingsRepository } from '@/features/settings/settings-store';
import { ContentHeader } from '@/features/templates/content-header';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';

export default function ActivityScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const activity = useDatabaseQuery(useCallback(() => activityRepository.get(id), [id]));
  const items = useDatabaseQuery(useCallback(() => activityRepository.listItems(id), [id]));
  const [isDeleted, setIsDeleted] = useState(false);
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
  const taskState = useMemo(
    () => ({
      checked: items.map((item) => item.checkedAt !== null),
      onToggle: isInProgress ? toggle : undefined,
    }),
    [items, isInProgress, toggle],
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
  const deleteBody = isOwn(activity)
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
    <View className="flex-1 bg-canvas">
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
                icon="trash-outline"
                label={t('activity.delete')}
                onPress={confirmDelete}
              />
            </View>
          ),
        }}
      />
      <ScrollView contentContainerClassName="px-gutter pb-8">
        <ContentHeader content={activity} />
        <PlannedTime activity={activity} onChange={() => change('/activity/[id]/time')} />
        <UpdateNotice activity={activity} />
        {activity.markdown.trim() ? (
          <TaskStateContext value={taskState}>
            <MarkdownView source={activity.markdown} title={activity.title} />
          </TaskStateContext>
        ) : (
          <Text tone="muted">{t('activity.noContent')}</Text>
        )}
      </ScrollView>
      <ActivityControls activity={activity} checked={taskState.checked} />
      {question ? (
        <ScopeDialog activity={activity} {...question} onClose={() => setQuestion(undefined)} />
      ) : null}
    </View>
  );
}

type IconButtonProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
};

function IconButton({ icon, label, onPress }: IconButtonProps) {
  const themeColors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="h-touch w-touch items-center justify-center active:opacity-60"
    >
      <Ionicons name={icon} size={22} color={themeColors.ink} accessible={false} />
    </Pressable>
  );
}
