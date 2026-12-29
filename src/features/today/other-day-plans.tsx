import { View } from 'react-native';

import { Appear } from '@/components/ui/motion';
import { Text } from '@/components/ui/text';
import { ActivityRow, Timeline } from '@/features/activities/activity-list';
import { withMoments, groupSameTime, type Timed } from '@/features/activities/same-time';
import { SameTimeBox } from '@/features/activities/same-time-box';
import type { CalendarItem } from '@/features/calendar/calendar';
import { useDescribeItem } from '@/features/calendar/use-calendar-items';
import type { LabelledCategory } from '@/features/templates/use-categories';
import { useNow } from '@/hooks/use-now';
import { useI18n } from '@/i18n/use-i18n';

type OtherDayPlansProps = {
  date: string;
  /** Also those that began the day before and end on this date. */
  items: readonly CalendarItem[];
  /** A trip is shown above, so the day isn't empty. */
  hasLongOnes: boolean;
  categories: ReadonlyMap<string, LabelledCategory>;
};

/** Everything on a day that isn't today, in time order and described as in Calendar. */
export function OtherDayPlans({ date, items, hasLongOnes, categories }: OtherDayPlansProps) {
  const { t } = useI18n();
  const describe = useDescribeItem();
  const now = useNow();
  if (items.length === 0 && hasLongOnes) return null;
  if (items.length === 0) {
    return (
      <Appear>
        <View className="items-center px-gutter py-16">
          <Text tone="muted">{t('calendar.nothing')}</Text>
        </View>
      </Appear>
    );
  }
  const byId = new Map(items.map((item) => [item.activity.id, item]));
  const groups = groupSameTime(withMoments(items.map(({ activity }) => activity)), now);
  const row = ({ activity }: Timed, isInBox: boolean) => {
    const item = byId.get(activity.id);
    return item ? (
      <ActivityRow
        key={activity.id}
        activity={activity}
        category={categories.get(activity.categoryId)}
        // The box already says that they overlap.
        detail={describe(isInBox ? { ...item, overlaps: false } : item, date, true)}
        on={isInBox ? 'surface' : 'canvas'}
      />
    ) : null;
  };
  return (
    <Timeline>
      {groups.map((group, index) => (
        <Appear key={group[0]?.activity.id} index={index}>
          {group.length > 1 ? (
            <SameTimeBox
              group={group}
              categories={categories}
              renderRow={(entry) => row(entry, true)}
            />
          ) : (
            group.map((entry) => row(entry, false))
          )}
        </Appear>
      ))}
    </Timeline>
  );
}
