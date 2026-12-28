import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { Text } from '@/components/ui/text';
import type { RowDetail } from '@/features/activities/activity-list';
import type { LabelledCategory } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { formatDay } from '@/utils/format-date';
import { dateOf, minutesBetween, type WallTime } from '@/utils/wall-time';

import { layoutDay, slotAt, type CalendarItem } from './calendar';
import { useDescribeItem } from './use-calendar-items';

/** At the normal text size. Half an hour is then just tall enough to tap. */
const HOUR_HEIGHT = 96;
const MIN_MINUTES = 30;
const LABEL_WIDTH = 44;
const EDGE = 12;
const MORE_WIDTH = 48;
/** What is shown first on a day with nothing planned. */
const MORNING = 8 * 60;

const hours = Array.from({ length: 25 }, (_, hour) => hour);

type DayViewProps = {
  date: string;
  now: WallTime;
  items: CalendarItem[];
  categories: ReadonlyMap<string, LabelledCategory>;
  /** A free time was tapped. */
  onPickTime: (start: WallTime) => void;
  /** Shows activities that had no room here. */
  onShowMore: () => void;
};

/** One day as a timeline. */
export function DayView({ date, now, items, categories, onPickTime, onShowMore }: DayViewProps) {
  const { t, language } = useI18n();
  const router = useRouter();
  const { width, fontScale } = useWindowDimensions();
  const describeItem = useDescribeItem();
  const themeColors = useThemeColors();

  const scale = Math.max(1, fontScale);
  const minuteHeight = (HOUR_HEIGHT * scale) / 60;
  const labelWidth = LABEL_WIDTH * scale + EDGE;
  const laneArea = width - labelWidth - EDGE;

  const { blocks, more } = layoutDay(items, date, MIN_MINUTES);
  const isToday = date === dateOf(now);
  const nowMinutes = minutesBetween(`${date}T00:00`, now);
  // Set once: a new value would scroll the timeline while the user is reading it.
  const [startsAt] = useState(() => {
    const minutes = isToday ? nowMinutes : (blocks[0]?.top ?? MORNING);
    return { x: 0, y: Math.max(0, minutes - 60) * minuteHeight };
  });

  return (
    <View className="flex-1">
      {blocks.length === 0 ? (
        <Text variant="detail" className="px-gutter py-2">
          {t('calendar.nothing')}
        </Text>
      ) : null}
      <ScrollView contentOffset={startsAt} contentContainerClassName="pb-24 pt-4">
        <View style={{ height: 24 * 60 * minuteHeight }}>
          <Pressable
            // The + button does the same for screen readers.
            importantForAccessibility="no"
            accessible={false}
            onPress={({ nativeEvent }) => {
              const start = slotAt(date, nativeEvent.locationY / minuteHeight, now);
              if (start) onPickTime(start);
            }}
            className="absolute inset-0"
          />
          <View
            pointerEvents="none"
            importantForAccessibility="no-hide-descendants"
            className="absolute inset-0"
          >
            {hours.map((hour) => (
              <View
                key={hour}
                className="absolute left-0 right-0 flex-row"
                style={{ top: hour * 60 * minuteHeight }}
              >
                <Text
                  variant="caption"
                  className="pr-2 text-right"
                  style={{ width: labelWidth, marginTop: -10 * scale }}
                >
                  {`${String(hour % 24).padStart(2, '0')}:00`}
                </Text>
                <View className="h-px flex-1 bg-line" />
              </View>
            ))}
          </View>

          {blocks.map(({ item, top, bottom, lane, lanes, isBesideMore }) => {
            const { activity, start } = item;
            const detail = describeItem(item);
            const category = categories.get(activity.categoryId);
            const laneWidth = (laneArea - (isBesideMore ? MORE_WIDTH : 0)) / lanes;
            // On the second day, the times alone would look like tonight's.
            const text =
              dateOf(start) < date
                ? `${formatDay(dateOf(start), date, language)} · ${detail.text}`
                : detail.text;
            return (
              <Block
                key={activity.id}
                title={activity.title}
                detail={{ ...detail, text }}
                color={activity.color ?? category?.color}
                isTall={bottom - top >= 60}
                style={{
                  top: top * minuteHeight + 1,
                  height: (bottom - top) * minuteHeight - 2,
                  left: labelWidth + lane * laneWidth,
                  width: laneWidth - 2,
                }}
                onPress={() =>
                  router.push({ pathname: '/activity/[id]', params: { id: activity.id } })
                }
              />
            );
          })}
          {more.map(({ top, count }) => (
            <Pressable
              key={top}
              accessibilityRole="button"
              accessibilityLabel={t('calendar.more', { count })}
              onPress={onShowMore}
              className="absolute items-center justify-center rounded-lg border border-line bg-surface active:opacity-60"
              style={{
                top: top * minuteHeight + 1,
                right: EDGE,
                width: MORE_WIDTH,
                height: MIN_MINUTES * minuteHeight - 2,
              }}
            >
              <Text variant="label" tone="accent">{`+${count}`}</Text>
            </Pressable>
          ))}

          {isToday ? (
            <View
              pointerEvents="none"
              className="absolute right-0 flex-row items-center"
              style={{ top: nowMinutes * minuteHeight - 4, left: labelWidth - 4 }}
            >
              <View
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: themeColors.accent }}
              />
              <View className="h-0.5 flex-1 bg-accent" />
            </View>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

type BlockProps = {
  title: string;
  detail: RowDetail;
  color?: string | null;
  /** Has room for more than two lines. */
  isTall: boolean;
  style: { top: number; height: number; left: number; width: number };
  onPress: () => void;
};

function Block({ title, detail, color, isTall, style, onPress }: BlockProps) {
  const themeColors: Record<string, string> = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${detail.text}`}
      onPress={onPress}
      style={style}
      className="absolute flex-row overflow-hidden rounded-lg border border-line bg-surface active:opacity-60"
    >
      <View
        className="w-1"
        style={{ backgroundColor: (color && themeColors[color]) ?? themeColors['category-other'] }}
      />
      <View className="flex-1 px-2">
        <Text
          variant="label"
          tone={detail.isFaded ? 'muted' : 'ink'}
          numberOfLines={isTall ? 2 : 1}
        >
          {title}
        </Text>
        <View className="flex-row items-center gap-1">
          {detail.icon ? (
            <Ionicons
              name={detail.icon}
              size={14}
              color={themeColors[detail.tone === 'danger' ? 'danger' : 'ink-muted']}
              accessible={false}
            />
          ) : null}
          <Text variant="caption" tone={detail.tone} numberOfLines={1} className="flex-1">
            {detail.text}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
