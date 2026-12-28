import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { ActivityRow } from '@/features/activities/activity-list';
import type { LabelledCategory } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { formatDay } from '@/utils/format-date';

import { groupByDate, weekOf, type CalendarItem } from './calendar';
import { useDescribeItem } from './use-calendar-items';

type WeekViewProps = {
  /** The list opens at this day. */
  date: string;
  today: string;
  firstWeekday: number;
  items: CalendarItem[];
  categories: ReadonlyMap<string, LabelledCategory>;
  onOpenDay: (date: string) => void;
};

/** Seven days as a list. Columns would be too narrow to read on a phone. */
export function WeekView({
  date,
  today,
  firstWeekday,
  items,
  categories,
  onOpenDay,
}: WeekViewProps) {
  const { t, language } = useI18n();
  const themeColors = useThemeColors();
  const describeItem = useDescribeItem();
  const byDate = groupByDate(items);
  const scroll = useRef<ScrollView>(null);
  const hasScrolled = useRef(false);

  return (
    <ScrollView ref={scroll} contentContainerClassName="pb-24">
      {weekOf(date, firstWeekday).map((day) => {
        const planned = byDate.get(day) ?? [];
        const isToday = day === today;
        const name = formatDay(day, today, language);
        return (
          <View
            key={day}
            className="border-b border-line pb-2"
            onLayout={({ nativeEvent }) => {
              if (day !== date || hasScrolled.current) return;
              hasScrolled.current = true;
              scroll.current?.scrollTo({ y: nativeEvent.layout.y, animated: false });
            }}
          >
            <Pressable
              accessibilityRole="button"
              onPress={() => onOpenDay(day)}
              className="min-h-touch flex-row items-center gap-2 px-gutter active:opacity-60"
            >
              <Text variant="label" tone={isToday ? 'accent' : 'ink'} className="flex-1">
                {isToday ? `${t('plan.today')} · ${name}` : name}
              </Text>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={themeColors['ink-muted']}
                accessible={false}
              />
            </Pressable>
            {planned.length === 0 ? (
              <Text variant="detail" className="px-gutter pb-2">
                {t('calendar.nothing')}
              </Text>
            ) : null}
            {planned.map((item) => (
              <ActivityRow
                key={item.activity.id}
                activity={item.activity}
                category={categories.get(item.activity.categoryId)}
                detail={describeItem(item)}
              />
            ))}
          </View>
        );
      })}
    </ScrollView>
  );
}
