import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { Activity } from '@/db/repositories/activity-repository';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';

import { activityRepository } from './activity-store';
import { useFinishedLabel } from './use-finished-label';

type ActivityControlsProps = { activity: Activity; checked: readonly boolean[] };

/** Always visible: progress, and the buttons to start, finish or reopen an activity. */
export function ActivityControls({ activity, checked }: ActivityControlsProps) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { id, status } = activity;

  return (
    <View
      className="gap-3 border-t border-line bg-surface px-gutter pt-3"
      style={{ paddingBottom: insets.bottom + 12 }}
    >
      {checked.length > 0 ? (
        status === 'planned' ? (
          <Text variant="label">{t('activity.startToTick')}</Text>
        ) : (
          <Progress checked={checked} />
        )
      ) : null}
      {status === 'planned' || status === 'in_progress' ? (
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Button
              label={t('activity.skip')}
              variant="secondary"
              onPress={() => attempt(t, () => activityRepository.skip(id))}
            />
          </View>
          <View className="flex-1">
            {status === 'planned' ? (
              <Button
                label={t('activity.start')}
                icon="play"
                onPress={() => attempt(t, () => activityRepository.startPlanned(id))}
              />
            ) : (
              <Button
                label={t('activity.complete')}
                icon="checkmark"
                onPress={() => attempt(t, () => activityRepository.complete(id))}
              />
            )}
          </View>
        </View>
      ) : (
        <View className="flex-row items-center gap-3">
          <FinishedLabel activity={activity} />
          {/* A button takes all the width it can get. */}
          <View className="flex-1">
            <Button
              label={t('activity.reopen')}
              variant="secondary"
              onPress={() => attempt(t, () => activityRepository.reopen(id))}
            />
          </View>
        </View>
      )}
    </View>
  );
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
  const { t } = useI18n();
  const total = checked.length;
  const done = checked.filter(Boolean).length;
  return (
    <View className="flex-row items-center gap-3">
      <View className="h-1 flex-1 overflow-hidden rounded-full bg-line">
        <View className="h-1 bg-accent" style={{ width: `${(done / total) * 100}%` }} />
      </View>
      <Text variant="label">{t('activity.progress', { checked: done, total })}</Text>
    </View>
  );
}
