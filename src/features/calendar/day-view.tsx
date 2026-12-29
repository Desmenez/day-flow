import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { useBarSpace } from '@/components/ui/bar-space';
import { ChoiceDialog } from '@/components/ui/choice-dialog';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { formatDay, formatLongDay } from '@/utils/format-date';
import { formatDuration } from '@/utils/format-duration';
import {
  addMinutes,
  dateOf,
  minutesBetween,
  shiftDate,
  timeOf,
  type WallTime,
} from '@/utils/wall-time';

import { freeTimes, isOnDate, layoutDay, slotAt, type CalendarItem } from './calendar';
import { LongBar } from './long-bar';
import { PlanBlock } from './plan-block';
import type { ItemContext } from './use-item-look';

/** At the normal text size. Half an hour is then just tall enough to tap. */
const HOUR_HEIGHT = 96;
const MIN_MINUTES = 30;
const LABEL_WIDTH = 46;
const EDGE = 14;
const MORE_WIDTH = 48;
/** What is shown first on a day with nothing planned. */
const MORNING = 8 * 60;

const hours = Array.from({ length: 25 }, (_, hour) => hour);

type DayViewProps = ItemContext & {
  date: string;
  now: WallTime;
  items: CalendarItem[];
  /** For a button above the tab bar. */
  extraSpace: number;
  /** A free time was tapped. */
  onPickTime: (start: WallTime) => void;
  onOpenDay: (date: string) => void;
};

/** One day as a timeline. */
export function DayView({
  date,
  now,
  items,
  extraSpace,
  onPickTime,
  onOpenDay,
  ...context
}: DayViewProps) {
  const { t, language } = useI18n();
  const router = useRouter();
  const themeColors = useThemeColors();
  const { width, fontScale } = useWindowDimensions();
  const space = useBarSpace() + extraSpace;
  const [shownMore, setShownMore] = useState<CalendarItem[]>();

  const scale = Math.max(1, fontScale);
  const minuteHeight = (HOUR_HEIGHT * scale) / 60;
  const labelWidth = LABEL_WIDTH * scale + EDGE;
  const laneArea = width - labelWidth - EDGE;

  const longOnes = items.filter((item) => item.isLong && isOnDate(item, date));
  const { blocks, more } = layoutDay(items, date, MIN_MINUTES);
  const free = freeTimes([...blocks, ...more], date, now);
  const today = dateOf(now);
  const isToday = date === today;
  const nowMinutes = minutesBetween(`${date}T00:00`, now);
  // Set once: a new value would scroll the timeline while the user is reading it.
  const [startsAt] = useState(() => {
    const minutes = isToday ? nowMinutes : (blocks[0]?.top ?? MORNING);
    return { x: 0, y: Math.max(0, minutes - 60) * minuteHeight };
  });

  const goesOn = blocks.some((block) => block.isToNext);
  const nextDate = shiftDate(date, 1);
  const dayAndTime = (time: WallTime) =>
    `${formatDay(dateOf(time), today, language)}, ${timeOf(time)}`;
  const open = (id: string) => router.push({ pathname: '/activity/[id]', params: { id } });

  return (
    <View className="flex-1">
      {longOnes.map((item) => (
        <LongBar key={item.activity.id} item={item} date={date} {...context} />
      ))}
      {blocks.length === 0 && longOnes.length === 0 ? (
        <Text variant="detail" className="px-gutter pb-2">
          {t('calendar.nothing')}
        </Text>
      ) : null}
      <ScrollView
        contentOffset={startsAt}
        contentContainerClassName="pt-4"
        contentContainerStyle={{ paddingBottom: space }}
      >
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
                  className="pr-2.5 text-right"
                  style={{
                    width: labelWidth,
                    marginTop: -10 * scale,
                    // The time it is now needs this place.
                    opacity: isToday && Math.abs(hour * 60 - nowMinutes) < 14 ? 0 : 1,
                  }}
                >
                  {`${String(hour % 24).padStart(2, '0')}:00`}
                </Text>
                <View
                  className={`flex-1 ${hour === 24 && goesOn ? 'h-0.5 bg-ink-muted' : 'h-px bg-line'}`}
                />
              </View>
            ))}
          </View>

          {free.map(({ start, end }) => (
            <Pressable
              key={start}
              accessibilityRole="button"
              accessibilityLabel={`${t('calendar.free', { duration: formatDuration(end - start, t) })}. ${t('calendar.schedule')}`}
              onPress={() => onPickTime(addMinutes(`${date}T00:00`, start))}
              className="absolute flex-row items-center justify-center gap-2 rounded-[18px] border border-dashed border-line bg-canvas active:bg-surface"
              style={{
                top: start * minuteHeight + 4,
                height: (end - start) * minuteHeight - 8,
                left: labelWidth,
                width: laneArea,
              }}
            >
              <Ionicons name="add" size={18} color={themeColors['ink-muted']} accessible={false} />
              <Text variant="label" numberOfLines={1}>
                {t('calendar.free', { duration: formatDuration(end - start, t) })}
              </Text>
            </Pressable>
          ))}

          {blocks.map((block) => {
            const { item, top, bottom, lane, lanes } = block;
            const laneWidth = (laneArea - (block.isBesideMore ? MORE_WIDTH + 4 : 0)) / lanes;
            return (
              <PlanBlock
                key={item.activity.id}
                item={item}
                isNarrow={lanes > 1}
                from={
                  block.isFromBefore
                    ? t('calendar.from', { time: dayAndTime(item.start) })
                    : undefined
                }
                until={
                  block.isToNext ? t('calendar.until', { time: dayAndTime(item.end) }) : undefined
                }
                style={{
                  top: top * minuteHeight + 1,
                  height: (bottom - top) * minuteHeight - (block.isToNext ? 1 : 2),
                  left: labelWidth + lane * laneWidth,
                  width: laneWidth - (lane < lanes - 1 ? 4 : 0),
                }}
                onPress={() => open(item.activity.id)}
                {...context}
              />
            );
          })}
          {more.map(({ top, items: hidden }) => (
            <Pressable
              key={top}
              accessibilityRole="button"
              accessibilityLabel={t('calendar.more', { count: hidden.length })}
              onPress={() => setShownMore(hidden)}
              className="absolute items-center justify-center rounded-[18px] border border-line bg-surface active:opacity-60"
              style={{
                top: top * minuteHeight + 1,
                right: EDGE,
                width: MORE_WIDTH,
                height: MIN_MINUTES * minuteHeight - 2,
              }}
            >
              <Text variant="label" tone="accent">{`+${hidden.length}`}</Text>
            </Pressable>
          ))}

          {isToday ? (
            <View
              pointerEvents="none"
              importantForAccessibility="no-hide-descendants"
              className="absolute left-1.5 right-0 flex-row items-center"
              style={{ top: nowMinutes * minuteHeight - 12 * scale, height: 24 * scale }}
            >
              <View
                className="items-center rounded-full bg-accent py-0.5"
                style={{ width: labelWidth - 12 }}
              >
                <Text variant="caption" tone="on-accent">
                  {timeOf(now)}
                </Text>
              </View>
              <View className="h-0.5 flex-1 bg-accent" />
            </View>
          ) : null}
        </View>
        {goesOn ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => onOpenDay(nextDate)}
            className="mt-1 min-h-touch flex-row items-center justify-center gap-1.5 active:opacity-60"
          >
            <Text variant="strong" tone="accent">
              {formatLongDay(nextDate, today, language).full}
            </Text>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={themeColors.accent}
              accessible={false}
            />
          </Pressable>
        ) : null}
      </ScrollView>
      {shownMore ? (
        <ChoiceDialog
          title={t('calendar.moreHere')}
          body={formatLongDay(date, today, language).full}
          choices={shownMore.map((item) => ({
            label: item.activity.title,
            detail: context.describe(item).text,
            onPress: () => open(item.activity.id),
          }))}
          onClose={() => setShownMore(undefined)}
        />
      ) : null}
    </View>
  );
}
