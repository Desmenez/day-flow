import { useRouter } from 'expo-router';
import { Alert, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';

import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { ActivityRow, Timeline, type RowDetail } from '@/features/activities/activity-list';
import { activityRepository } from '@/features/activities/activity-store';
import { sideSwipe } from '@/features/calendar/side-swipe';
import type { LabelledCategory } from '@/features/templates/use-categories';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';

import { UndoBar } from './undo-bar';
import type { Finishing } from './use-finishing';

type ActivitySheetProps = {
  title: string;
  hint?: string;
  activities: readonly ActivitySummary[];
  categories: ReadonlyMap<string, LabelledCategory>;
  describe: (activity: ActivitySummary) => RowDetail;
  /** For activities that can still be completed or skipped. */
  finishing?: Finishing;
  /** Offers to skip all of them, if there is more than one. */
  canSkipAll?: boolean;
  onClose: () => void;
};

/** A list in a small window. Tapping an activity opens it. */
export function ActivitySheet({
  title,
  hint,
  activities,
  categories,
  describe,
  finishing,
  canSkipAll = false,
  onClose,
}: ActivitySheetProps) {
  const { t } = useI18n();
  const router = useRouter();

  const skipAll = () => {
    const ids = activities.map(({ id }) => id);
    Alert.alert(
      t('today.skipAll.title', { count: ids.length }),
      t('today.skipAll.body'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('today.skipAll'),
          onPress: () => {
            if (attempt(t, () => activityRepository.skipAll(ids))) onClose();
          },
        },
      ],
      { cancelable: true },
    );
  };

  return (
    <Sheet
      title={title}
      actions={
        canSkipAll && activities.length > 1 ? (
          <View className="flex-1">
            <Button label={t('today.skipAll')} variant="secondary" onPress={skipAll} />
          </View>
        ) : undefined
      }
      notice={finishing?.last ? <UndoBar {...finishing} /> : undefined}
      onClose={onClose}
    >
      {hint ? <Text tone="muted">{hint}</Text> : null}
      {/* There is no other day here, but a fast swipe that nothing takes would count as a tap. */}
      <GestureDetector gesture={sideSwipe(() => undefined)}>
        <View className="-mx-gutter" collapsable={false}>
          <Timeline>
            {activities.map((activity) => (
              <ActivityRow
                key={activity.id}
                activity={activity}
                category={categories.get(activity.categoryId)}
                detail={describe(activity)}
                slide={finishing?.actionsFor(activity)}
                onPress={() => {
                  // The window would stay in front of the activity.
                  onClose();
                  router.push({ pathname: '/activity/[id]', params: { id: activity.id } });
                }}
              />
            ))}
          </Timeline>
        </View>
      </GestureDetector>
    </Sheet>
  );
}
