import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { useBarSpace } from '@/components/ui/bar-space';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { formatDay, formatWeekday } from '@/utils/format-date';
import { dateOf, minutesBetween, type WallTime } from '@/utils/wall-time';

import { barsOf, countOf, groupByDate, layoutDay, type Bar, type CalendarItem } from './calendar';
import { PhotoFill } from './photo-fill';
import { useItemLook, type ItemContext } from './use-item-look';

/** All 24 hours then almost fit on a phone. */
const HOUR_HEIGHT = 25;
/** As short as a block may be, so that it can be tapped. */
const MIN_MINUTES = 60;
const LABEL_WIDTH = 34;
const EDGE = 8;
const GAP = 3;
const BAR_HEIGHT = 30;
/** Seven days have to fit beside each other, so their text grows only a little. */
const MAX_TEXT = 1.15;

const labels = [0, 6, 12, 18, 24];

type WeekViewProps = ItemContext & {
  week: string[];
  now: WallTime;
  items: CalendarItem[];
  /** For a button above the tab bar. */
  extraSpace: number;
  onOpenDay: (date: string) => void;
};

/** Seven days side by side. Short activities only have room for their icon. */
export function WeekView({ week, now, items, extraSpace, onOpenDay, ...context }: WeekViewProps) {
  const { t, language } = useI18n();
  const router = useRouter();
  const { width, fontScale } = useWindowDimensions();
  const space = useBarSpace() + extraSpace;
  const scale = Math.min(Math.max(1, fontScale), MAX_TEXT);
  const minuteHeight = (HOUR_HEIGHT * scale) / 60;
  const labelWidth = LABEL_WIDTH * scale;
  const columnWidth = (width - labelWidth - EDGE) / 7;

  const today = dateOf(now);
  const todayIndex = week.indexOf(today);
  const byDate = groupByDate(items, week);
  const bars = barsOf(items, week);
  const lanes = bars.reduce((most, bar) => Math.max(most, bar.lane + 1), 0);
  const open = (item: CalendarItem) =>
    router.push({ pathname: '/activity/[id]', params: { id: item.activity.id } });

  return (
    <View className="flex-1">
      <View className="flex-row pb-1.5" style={{ paddingLeft: labelWidth, paddingRight: EDGE }}>
        {week.map((day) => {
          const { total } = countOf(byDate.get(day) ?? []);
          const isToday = day === today;
          return (
            <Pressable
              key={day}
              accessibilityRole="button"
              accessibilityLabel={[
                formatDay(day, today, language),
                isToday && t('plan.today'),
                total > 0 ? t('calendar.count', { count: total }) : t('calendar.nothing'),
              ]
                .filter(Boolean)
                .join(', ')}
              onPress={() => onOpenDay(day)}
              className="min-h-touch flex-1 active:opacity-60"
              style={{ paddingHorizontal: GAP / 2 }}
            >
              <View
                className={`flex-1 items-center justify-center rounded-[18px] py-1 ${isToday ? 'bg-accent' : ''}`}
              >
                <Text
                  variant="caption"
                  tone={isToday ? 'on-accent' : 'muted'}
                  numberOfLines={1}
                  maxFontSizeMultiplier={MAX_TEXT}
                >
                  {formatWeekday(day, language)}
                </Text>
                <Text
                  variant="strong"
                  tone={isToday ? 'on-accent' : 'ink'}
                  maxFontSizeMultiplier={MAX_TEXT}
                >
                  {Number(day.slice(8))}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      {lanes > 0 ? (
        <View style={{ height: lanes * (BAR_HEIGHT + GAP) + 3 }}>
          {bars.map((bar) => (
            <WeekBar
              key={bar.item.activity.id}
              bar={bar}
              style={{
                top: bar.lane * (BAR_HEIGHT + GAP),
                height: BAR_HEIGHT,
                left: labelWidth + bar.first * columnWidth + GAP / 2,
                width: (bar.last - bar.first + 1) * columnWidth - GAP,
              }}
              onPress={() => open(bar.item)}
              {...context}
            />
          ))}
        </View>
      ) : null}
      <ScrollView
        contentContainerClassName="pt-2.5"
        contentContainerStyle={{ paddingBottom: space }}
      >
        <View style={{ height: 24 * 60 * minuteHeight }}>
          {todayIndex >= 0 ? (
            <View
              className="absolute -top-1 bottom-0 rounded-t-2xl bg-accent/10"
              style={{ left: labelWidth + todayIndex * columnWidth, width: columnWidth }}
            />
          ) : null}
          <View
            pointerEvents="none"
            importantForAccessibility="no-hide-descendants"
            className="absolute inset-0"
          >
            {labels.map((hour) => (
              <View
                key={hour}
                className="absolute left-0 right-0 flex-row"
                style={{ top: hour * 60 * minuteHeight }}
              >
                <Text
                  variant="caption"
                  className="pr-2 text-right"
                  maxFontSizeMultiplier={MAX_TEXT}
                  style={{ width: labelWidth, marginTop: -10 * scale }}
                >
                  {String(hour % 24).padStart(2, '0')}
                </Text>
                <View className="h-px flex-1 bg-line" />
              </View>
            ))}
          </View>
          {week.map((day, index) => {
            const { blocks, more } = layoutDay(items, day, MIN_MINUTES);
            const left = labelWidth + index * columnWidth;
            return (
              <View
                key={day}
                className="absolute bottom-0 top-0"
                style={{ left, width: columnWidth, paddingHorizontal: GAP / 2 }}
              >
                <Pressable
                  // The date above does the same for screen readers.
                  importantForAccessibility="no"
                  accessible={false}
                  onPress={() => onOpenDay(day)}
                  className="absolute inset-0"
                />
                {blocks.map((block) => {
                  const area = columnWidth - GAP - (block.isBesideMore ? 14 : 0);
                  const laneWidth = area / block.lanes;
                  return (
                    <WeekBlock
                      key={block.item.activity.id}
                      item={block.item}
                      isFromBefore={block.isFromBefore}
                      isToNext={block.isToNext}
                      isNarrow={block.lanes > 1}
                      style={{
                        top: block.top * minuteHeight + 0.5,
                        height: (block.bottom - block.top) * minuteHeight - 1,
                        left: GAP / 2 + block.lane * laneWidth,
                        width: laneWidth - (block.lane < block.lanes - 1 ? 2 : 0),
                      }}
                      onPress={() => open(block.item)}
                      {...context}
                    />
                  );
                })}
                {more.map(({ top, items: hidden }) => (
                  <Pressable
                    key={top}
                    accessibilityRole="button"
                    accessibilityLabel={t('calendar.more', { count: hidden.length })}
                    onPress={() => onOpenDay(day)}
                    hitSlop={6}
                    className="absolute right-0 items-center justify-center active:opacity-60"
                    style={{ top: top * minuteHeight, width: 16, height: 24 }}
                  >
                    <Text variant="caption" tone="accent" maxFontSizeMultiplier={1}>
                      {`+${hidden.length}`}
                    </Text>
                  </Pressable>
                ))}
              </View>
            );
          })}
          {todayIndex >= 0 ? (
            <View
              pointerEvents="none"
              className="absolute h-[3px] rounded-full bg-ink"
              style={{
                top: minutesBetween(`${today}T00:00`, now) * minuteHeight - 1.5,
                left: labelWidth + todayIndex * columnWidth - 1,
                width: columnWidth + 2,
              }}
            />
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

type Place = { top: number; height: number; left: number; width: number };

type WeekBlockProps = ItemContext & {
  item: CalendarItem;
  isFromBefore: boolean;
  isToNext: boolean;
  isNarrow: boolean;
  style: Place;
  onPress: () => void;
};

/** An activity in the column of its day: its icon, and its title if there is room. */
function WeekBlock({
  item,
  isFromBefore,
  isToNext,
  isNarrow,
  style,
  onPress,
  ...context
}: WeekBlockProps) {
  const themeColors = useThemeColors();
  const look = useItemLook(item, context);
  const { detail, fill, photo, isOutline, isFaded } = look;
  const { title } = item.activity;
  const color = photo ? themeColors['on-shade'] : look.iconColor;
  const arrows = isToNext ? 18 : 0;
  const lines = isNarrow ? 0 : Math.min(2, Math.floor((style.height - 28 - arrows) / 17));
  const corners = `${isFromBefore ? '' : 'rounded-t-xl'} ${isToNext ? '' : 'rounded-b-xl'}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${detail.text}`}
      onPress={onPress}
      style={style}
      className={`absolute items-center justify-center overflow-hidden bg-canvas active:opacity-60 ${corners}`}
    >
      {photo ? <PhotoFill uri={photo.uri} shade="all" isFaded={isFaded} /> : null}
      <View
        pointerEvents="none"
        className={`absolute inset-0 ${corners}`}
        style={
          photo || isOutline
            ? {
                borderColor: fill,
                borderWidth: 1.5,
                borderTopWidth: isFromBefore ? 0 : 1.5,
                borderBottomWidth: isToNext ? 0 : 1.5,
              }
            : { backgroundColor: look.background }
        }
      />
      <Ionicons
        name={isFromBefore ? 'arrow-up' : look.icon}
        size={isNarrow ? 12 : 15}
        color={color}
      />
      {lines > 0 ? (
        <Text
          variant="caption"
          numberOfLines={lines}
          maxFontSizeMultiplier={MAX_TEXT}
          className="px-0.5 text-center"
          style={{
            fontSize: 11,
            lineHeight: 17,
            color: photo ? themeColors['on-shade'] : look.textColor,
          }}
        >
          {title}
        </Text>
      ) : null}
      {isToNext && style.height >= 44 ? (
        <Ionicons name="arrow-down" size={13} color={color} />
      ) : null}
    </Pressable>
  );
}

type WeekBarProps = ItemContext & { bar: Bar; style: Place; onPress: () => void };

/** An activity of several days, across their columns. */
function WeekBar({ bar, style, onPress, ...context }: WeekBarProps) {
  const themeColors = useThemeColors();
  const look = useItemLook(bar.item, context);
  const { detail, fill, photo, isOutline, isFaded } = look;
  const { title } = bar.item.activity;
  const color = photo ? themeColors['on-shade'] : look.textColor;
  const corners = `${bar.isFromBefore ? '' : 'rounded-l-xl'} ${bar.isToNext ? '' : 'rounded-r-xl'}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${detail.text}`}
      hitSlop={{ top: 4, bottom: 4 }}
      onPress={onPress}
      style={style}
      className={`absolute flex-row items-center justify-center gap-1.5 overflow-hidden bg-canvas px-2 active:opacity-60 ${corners}`}
    >
      {photo ? <PhotoFill uri={photo.uri} shade="all" isFaded={isFaded} /> : null}
      <View
        pointerEvents="none"
        className={`absolute inset-0 ${corners}`}
        style={
          photo || isOutline
            ? { borderColor: fill, borderWidth: 1.5 }
            : { backgroundColor: look.background }
        }
      />
      <Ionicons name={look.icon} size={15} color={photo ? color : look.iconColor} />
      <Text
        variant="caption"
        numberOfLines={1}
        maxFontSizeMultiplier={MAX_TEXT}
        className="shrink"
        style={{ color }}
      >
        {title}
      </Text>
    </Pressable>
  );
}
