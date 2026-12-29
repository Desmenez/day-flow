import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { Template } from '@/db/repositories/template-repository';
import { useDatabaseQuery } from '@/db/use-database-query';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';

import { activityRepository, repeats, startActivity } from './activity-store';
import { groupPlanned } from './today';
import { useDescribePlan } from './use-describe-plan';
import { useFinishedLabel } from './use-finished-label';

/** On a template: starts, continues or schedules an activity. */
export function TemplateActivityPanel({ template }: { template: Template }) {
  const { t } = useI18n();
  const router = useRouter();
  const finishedLabel = useFinishedLabel();
  const { id: templateId } = template;
  const { current, finished } = useDatabaseQuery(
    useCallback(() => activityRepository.findLatest(templateId), [templateId]),
  );

  const timesFinished = useDatabaseQuery(
    useCallback(() => activityRepository.countFinished(templateId), [templateId]),
  );

  const { now, timeZone, describePlan } = useDescribePlan();
  const allPlanned = useDatabaseQuery(useCallback(() => repeats.listCurrent(now), [now]));

  const { overdue, today, upcoming } = groupPlanned(
    allPlanned.filter((activity) => activity.templateId === templateId),
    now,
    timeZone,
  );
  /** Planned for about now, so probably the one the user means to start. */
  const due = today[0] ?? overdue.at(-1);
  const next = due ?? upcoming[0]?.activities[0];
  const nextPlan = next && describePlan(next);
  const nextTime = nextPlan ? `${nextPlan.day}, ${nextPlan.time}` : '';

  const open = (id: string) => router.push({ pathname: '/activity/[id]', params: { id } });
  const openStarted = (id: string) =>
    router.push({ pathname: '/activity/[id]', params: { id, started: '1' } });
  const startNew = () =>
    attempt(t, () => {
      // Ignores a second tap that arrives before this screen shows the first one's activity.
      if (activityRepository.findLatest(templateId).current?.id !== current?.id) return;
      openStarted(startActivity(template));
    });
  const start = () => {
    if (!due) return startNew();
    const startPlanned = () => {
      if (attempt(t, () => activityRepository.startPlanned(due.id))) openStarted(due.id);
    };
    Alert.alert(
      t('plan.startWhich.title'),
      t('plan.startWhich.body', { time: nextTime }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('plan.startWhich.new'), onPress: startNew },
        { text: t('plan.startWhich.planned'), onPress: startPlanned },
      ],
      { cancelable: true },
    );
  };
  const schedule = () =>
    router.push({ pathname: '/template/[id]/schedule', params: { id: templateId } });

  return (
    <View className="gap-2 pb-6">
      {current ? (
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Button label={t('activity.continue')} icon="play" onPress={() => open(current.id)} />
          </View>
          <View className="flex-1">
            <Button label={t('activity.startAgain')} variant="secondary" onPress={start} />
          </View>
        </View>
      ) : (
        <Button label={t('activity.start')} icon="play" onPress={start} />
      )}
      <Button
        label={t('plan.schedule')}
        icon="calendar-outline"
        variant="secondary"
        onPress={schedule}
      />
      {next && nextPlan ? (
        <LinkRow
          label={t(nextPlan.state === 'overdue' ? 'plan.overdue' : 'plan.plannedFor', {
            time: nextTime,
          })}
          onPress={() => open(next.id)}
        />
      ) : null}
      {finished ? (
        <LinkRow label={finishedLabel(finished)} onPress={() => open(finished.id)} />
      ) : null}
      {timesFinished > 1 ? (
        <LinkRow
          label={t('history.ofTemplate', { count: timesFinished })}
          onPress={() =>
            router.push({ pathname: '/template/[id]/history', params: { id: templateId } })
          }
        />
      ) : null}
    </View>
  );
}

function LinkRow({ label, onPress }: { label: string; onPress: () => void }) {
  const themeColors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-touch flex-row items-center gap-2 active:opacity-60"
    >
      <Text variant="label" className="flex-1">
        {label}
      </Text>
      <Ionicons
        name="chevron-forward"
        size={18}
        color={themeColors['ink-muted']}
        accessible={false}
      />
    </Pressable>
  );
}
