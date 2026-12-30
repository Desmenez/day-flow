import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import { BottomBar } from '@/components/ui/bottom-bar';
import { Button } from '@/components/ui/button';
import { ProgressFill, SoftSwap } from '@/components/ui/motion';
import { Text } from '@/components/ui/text';
import type { Activity } from '@/db/repositories/activity-repository';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';
import { dateOf, daysBetween, toWallTime } from '@/utils/wall-time';

import { activityRepository } from './activity-store';
import { isForLater, movePlanTo, planOf } from './plan';
import { useDescribePlan } from './use-describe-plan';
import { useFinishedLabel } from './use-finished-label';

type ActivityControlsProps = { activity: Activity; checked: readonly boolean[] };

/** Always visible: progress, and the buttons to start, finish or reopen an activity. */
export function ActivityControls({ activity, checked }: ActivityControlsProps) {
  const { t } = useI18n();
  const { id, status } = activity;
  const startsOn = useStartsOn(activity);

  return (
    <BottomBar>
      {checked.length > 0 && !startsOn ? (
        status === 'planned' ? (
          <Text variant="label" className="text-center">
            {t('activity.startToTick')}
          </Text>
        ) : (
          <Progress checked={checked} />
        )
      ) : null}
      {status === 'planned' || status === 'in_progress' ? (
        <SoftSwap key={status}>
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Button
                label={t('activity.skip')}
                variant="secondary"
                isLarge
                onPress={() => attempt(t, () => activityRepository.skip(id))}
              />
            </View>
            <View className="flex-[1.8]">
              {startsOn ? (
                <View className="min-h-[60px] justify-center">
                  <Text tone="muted" className="text-center">
                    {startsOn}
                  </Text>
                </View>
              ) : status === 'planned' ? (
                <Button
                  label={t('activity.start')}
                  icon="play"
                  isLarge
                  onPress={() => attempt(t, () => activityRepository.startPlanned(id))}
                />
              ) : (
                <Button
                  label={t('activity.complete')}
                  icon="checkmark"
                  isLarge
                  onPress={() => attempt(t, () => activityRepository.complete(id))}
                />
              )}
            </View>
          </View>
        </SoftSwap>
      ) : (
        <SoftSwap key={status}>
          <View className="flex-row items-center gap-3">
            <FinishedLabel activity={activity} />
            {/* A button takes all the width it can get. */}
            <View className="flex-1">
              <Button
                label={t('activity.reopen')}
                variant="secondary"
                isLarge
                onPress={() => attempt(t, () => activityRepository.reopen(id))}
              />
            </View>
          </View>
        </SoftSwap>
      )}
    </BottomBar>
  );
}

/** Before the day of a plan, when it can be started. The user took tomorrow's for today's. */
function useStartsOn(activity: Activity): string | undefined {
  const { t } = useI18n();
  const { now, timeZone, describeDay } = useDescribePlan();
  const today = dateOf(toWallTime(now, timeZone));
  const plan = planOf(activity);
  if (activity.status !== 'planned' || !plan || !isForLater(activity, { today, timeZone })) {
    return undefined;
  }
  const date = dateOf(movePlanTo(plan, timeZone).start);
  return daysBetween(today, date) === 1
    ? t('activity.startTomorrow')
    : t('activity.startOn', { day: describeDay(date) });
}

function FinishedLabel({ activity }: { activity: Activity }) {
  const themeColors = useThemeColors();
  const finishedLabel = useFinishedLabel();
  const isCompleted = activity.status === 'completed';
  return (
    <View accessibilityLiveRegion="polite" className="flex-1 flex-row items-center gap-2">
      <Ionicons
        name={isCompleted ? 'checkmark-circle' : 'play-skip-forward-circle'}
        size={22}
        color={themeColors[isCompleted ? 'accent' : 'ink-muted']}
        accessible={false}
      />
      <Text variant="strong" className="flex-1">
        {finishedLabel(activity)}
      </Text>
    </View>
  );
}

function Progress({ checked }: { checked: readonly boolean[] }) {
  const themeColors = useThemeColors();
  const { t } = useI18n();
  const total = checked.length;
  const done = checked.filter(Boolean).length;
  return (
    <View className="flex-row items-center gap-3 px-2">
      <View className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
        <ProgressFill share={done / total} color={themeColors.accent} />
      </View>
      <Text variant="label">{t('activity.progress', { checked: done, total })}</Text>
    </View>
  );
}
