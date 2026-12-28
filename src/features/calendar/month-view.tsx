import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { Text } from '@/components/ui/text';
import type { LabelledCategory } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { formatDay, formatWeekday } from '@/utils/format-date';

import { groupByDate, monthWeeks, type CalendarItem } from './calendar';

const DOTS = 3;

type MonthViewProps = {
  date: string;
  today: string;
  firstWeekday: number;
  items: CalendarItem[];
  categories: ReadonlyMap<string, LabelledCategory>;
  onOpenDay: (date: string) => void;
};

/** A dot for each activity, in the colour of its category. Skipped ones aren't counted. */
export function MonthView({
  date,
  today,
  firstWeekday,
  items,
  categories,
  onOpenDay,
}: MonthViewProps) {
  const { language } = useI18n();
  const { fontScale } = useWindowDimensions();
  const weeks = monthWeeks(date, firstWeekday);
  const byDate = groupByDate(items.filter((item) => item.activity.status !== 'skipped'));
  const colorOf = ({ activity }: CalendarItem) =>
    activity.color ?? categories.get(activity.categoryId)?.color;

  return (
    <ScrollView contentContainerClassName="px-2 pb-24">
      <View className="flex-row" importantForAccessibility="no-hide-descendants">
        {weeks[0]?.map((day) => (
          <Text key={day} variant="caption" numberOfLines={1} className="flex-1 py-2 text-center">
            {formatWeekday(day, language)}
          </Text>
        ))}
      </View>
      {weeks.map((week) => (
        <View key={week[0]} className="flex-row border-t border-line">
          {week.map((day) => (
            <DayCell
              key={day}
              day={day}
              label={formatDay(day, today, language)}
              isToday={day === today}
              isOtherMonth={day.slice(0, 7) !== date.slice(0, 7)}
              colors={(byDate.get(day) ?? []).map(colorOf)}
              minHeight={64 * Math.max(1, fontScale)}
              onPress={() => onOpenDay(day)}
            />
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

type DayCellProps = {
  day: string;
  label: string;
  isToday: boolean;
  isOtherMonth: boolean;
  /** One for each activity. */
  colors: (string | null | undefined)[];
  minHeight: number;
  onPress: () => void;
};

function DayCell({ day, label, isToday, isOtherMonth, colors, minHeight, onPress }: DayCellProps) {
  const { t } = useI18n();
  const themeColors: Record<string, string> = useThemeColors();
  const count = colors.length;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        label,
        isToday && t('plan.today'),
        count > 0 ? t('calendar.count', { count }) : t('calendar.nothing'),
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={onPress}
      style={{ minHeight }}
      className="flex-1 items-center gap-1 py-1 active:bg-surface"
    >
      <View className={`min-w-8 items-center rounded-full px-1 py-1 ${isToday ? 'bg-accent' : ''}`}>
        <Text variant="label" tone={isToday ? 'on-accent' : isOtherMonth ? 'muted' : 'ink'}>
          {Number(day.slice(8))}
        </Text>
      </View>
      {count > 0 ? (
        <View className="flex-row items-center gap-1">
          {colors.slice(0, DOTS).map((color, index) => (
            <View
              key={index}
              className="h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor: (color && themeColors[color]) ?? themeColors['category-other'],
              }}
            />
          ))}
          {count > DOTS ? <Text variant="caption">+</Text> : null}
        </View>
      ) : null}
    </Pressable>
  );
}
