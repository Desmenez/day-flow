import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Glide, ProgressFill, SoftSwap } from '@/components/ui/motion';
import { Text } from '@/components/ui/text';
import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { ActivityRow, Timeline } from '@/features/activities/activity-list';
import { useFinishedLabel } from '@/features/activities/use-finished-label';
import type { LabelledCategory } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import type { DayProgress } from './day-progress';

type DoneCardProps = {
  progress: DayProgress;
  /** Completed or skipped today. */
  finished: ActivitySummary[];
  categories: ReadonlyMap<string, LabelledCategory>;
};

/** How much of today is done. Tapping it shows what was completed or skipped. */
export function DoneCard({ progress, finished, categories }: DoneCardProps) {
  const { t } = useI18n();
  const themeColors = useThemeColors();
  const finishedLabel = useFinishedLabel();
  const [isOpen, setIsOpen] = useState(false);
  const { done, total } = progress;
  const canOpen = finished.length > 0;
  if (total === 0 && !canOpen) return null;

  return (
    <Glide style={{ marginHorizontal: 14, marginBottom: 10, borderRadius: 24, overflow: 'hidden' }}>
      <View className="rounded-card bg-surface">
        <Pressable
          accessibilityRole={canOpen ? 'button' : undefined}
          accessibilityState={canOpen ? { expanded: isOpen } : undefined}
          disabled={!canOpen}
          onPress={() => setIsOpen(!isOpen)}
          className="min-h-[52px] flex-row items-center gap-3 px-4 py-2 active:opacity-60"
        >
          <Ionicons
            name={done > 0 ? 'checkmark-circle' : 'ellipse-outline'}
            size={24}
            color={themeColors[done > 0 ? 'accent' : 'ink-muted']}
            accessible={false}
          />
          <Text variant="strong" className="shrink">
            {total > 0 ? t('today.progress', { done, total }) : t('today.done')}
          </Text>
          <View className="h-[7px] min-w-[40px] flex-1 overflow-hidden rounded-full bg-line">
            <ProgressFill share={total > 0 ? done / total : 0} color={themeColors.accent} />
          </View>
          {canOpen ? (
            <Ionicons
              name={isOpen ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={themeColors['ink-muted']}
              accessible={false}
            />
          ) : null}
        </Pressable>
        {isOpen && canOpen ? (
          <SoftSwap>
            <View className="-mx-1.5 pb-2">
              <Timeline>
                {finished.map((activity) => (
                  <ActivityRow
                    key={activity.id}
                    activity={activity}
                    category={categories.get(activity.categoryId)}
                    detail={{
                      text: finishedLabel(activity),
                      isFaded: true,
                      isHollow: activity.status === 'skipped',
                    }}
                  />
                ))}
              </Timeline>
            </View>
          </SoftSwap>
        ) : null}
      </View>
    </Glide>
  );
}
