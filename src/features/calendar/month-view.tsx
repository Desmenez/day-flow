import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { useBarSpace } from '@/components/ui/bar-space';
import { SoftSwap } from '@/components/ui/motion';
import { Text } from '@/components/ui/text';
import { usePhoto } from '@/features/photos/use-photo';
import { CategoryBadge } from '@/features/templates/category-badge';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { formatDay, formatLongDay, formatWeekday } from '@/utils/format-date';
import { timeOf } from '@/utils/wall-time';

import {
  barsOf,
  countOf,
  dayOfLong,
  groupByDate,
  hasName,
  monthWeeks,
  type Bar,
  type CalendarItem,
} from './calendar';
import { useDescribeCount } from './use-describe-count';
import { PhotoFill } from './photo-fill';
import { useItemLook, type ItemContext } from './use-item-look';

/** Room for the number, two bars and the dots. */
const CELL_HEIGHT = 80;
/** The room for the number of the day. */
const NUMBER_HEIGHT = 29;
const DOT = 5;
/** As many as the days above Today have. */
const MAX_DOTS = 3;
const BAR_HEIGHT = 18;
/** More events on one day than this are only counted. */
const MAX_BARS = 2;
const EDGE = 9;
const GAP = 4;
/** Between a bar and the edge of its day. A name needs all the room there is. */
const INSET = 2;
/** Seven days have to fit beside each other, so their text grows only a little. */
const MAX_TEXT = 1.15;

type MonthViewProps = ItemContext & {
  /** The day whose activities are listed below. */
  date: string;
  today: string;
  firstWeekday: number;
  items: CalendarItem[];
  /** For a button above the tab bar. */
  extraSpace: number;
  onSelect: (date: string) => void;
  onOpenDay: (date: string) => void;
};

/** The names of events, a dot for each routine, and the chosen day below. */
export function MonthView({
  date,
  today,
  firstWeekday,
  items,
  extraSpace,
  onSelect,
  onOpenDay,
  ...context
}: MonthViewProps) {
  const { language } = useI18n();
  const { width, fontScale } = useWindowDimensions();
  const space = useBarSpace() + extraSpace;
  const scale = Math.min(Math.max(1, fontScale), MAX_TEXT);
  const columnWidth = (width - 2 * EDGE) / 7;
  const weeks = monthWeeks(date, firstWeekday);
  const shown = items.filter((item) => item.activity.status !== 'skipped');
  const byDate = groupByDate(shown, weeks.flat());

  return (
    <ScrollView
      contentContainerStyle={{ paddingHorizontal: EDGE, paddingBottom: space }}
      showsVerticalScrollIndicator={false}
    >
      <View className="flex-row" importantForAccessibility="no-hide-descendants">
        {weeks[0]?.map((day) => (
          <Text
            key={day}
            variant="caption"
            numberOfLines={1}
            maxFontSizeMultiplier={MAX_TEXT}
            className="flex-1 pb-1.5 text-center"
          >
            {formatWeekday(day, language)}
          </Text>
        ))}
      </View>
      {weeks.map((week) => {
        const allBars = barsOf(shown, week, hasName);
        const bars = allBars.filter((bar) => bar.lane < MAX_BARS);
        return (
          <View key={week[0]} style={{ height: CELL_HEIGHT * scale + GAP }}>
            <View className="flex-1 flex-row">
              {week.map((day, column) => {
                const events = allBars
                  .filter((bar) => bar.first <= column && column <= bar.last)
                  .sort((a, b) => a.lane - b.lane);
                const items = byDate.get(day) ?? [];
                return (
                  <DayCell
                    key={day}
                    day={day}
                    label={formatDay(day, today, language)}
                    isToday={day === today}
                    isPast={day < today}
                    isSelected={day === date}
                    isOtherMonth={day.slice(0, 7) !== date.slice(0, 7)}
                    events={events.map(({ item }) => item)}
                    hidden={events.filter(({ lane }) => lane >= MAX_BARS).length}
                    dots={items.filter((item) => !hasName(item)).length}
                    count={items.length}
                    scale={scale}
                    onPress={() => onSelect(day)}
                    {...context}
                  />
                );
              })}
            </View>
            {bars.map((bar) => (
              <MonthBar
                key={bar.item.activity.id}
                bar={bar}
                isPast={(week[bar.last] ?? '') < today}
                style={{
                  top: NUMBER_HEIGHT * scale + bar.lane * (BAR_HEIGHT * scale + 2),
                  height: BAR_HEIGHT * scale,
                  left: bar.first * columnWidth + GAP / 2 + (bar.isFromBefore ? 0 : INSET),
                  width:
                    (bar.last - bar.first + 1) * columnWidth -
                    GAP -
                    (bar.isFromBefore ? 0 : INSET) -
                    (bar.isToNext ? 0 : INSET),
                }}
                {...context}
              />
            ))}
          </View>
        );
      })}
      <SoftSwap key={date}>
        <DayCard
          date={date}
          today={today}
          items={byDate.get(date) ?? []}
          onOpen={() => onOpenDay(date)}
          {...context}
        />
      </SoftSwap>
    </ScrollView>
  );
}

type DayCellProps = Pick<ItemContext, 'covers'> & {
  day: string;
  label: string;
  isToday: boolean;
  isPast: boolean;
  isSelected: boolean;
  isOtherMonth: boolean;
  /** Those with a bar, also if there is no room for it. */
  events: CalendarItem[];
  /** How many events have no room. */
  hidden: number;
  /** How many activities aren't events. */
  dots: number;
  /** Of all activities. */
  count: number;
  scale: number;
  onPress: () => void;
};

function DayCell({
  day,
  label,
  isToday,
  isPast,
  isSelected,
  isOtherMonth,
  events,
  hidden,
  dots,
  count,
  scale,
  onPress,
  covers,
}: DayCellProps) {
  const { t } = useI18n();
  const themeColors: Record<string, string> = useThemeColors();
  // Only of an event, or a recipe would stand out more than a birthday. A trip only has its bar,
  // and a repeat would put the same photo on many days.
  const withPhoto = events.find(
    ({ activity, isLong }) => !isLong && !activity.seriesId && covers.has(activity.id),
  );
  const photo = usePhoto(withPhoto && covers.get(withPhoto.activity.id));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
      accessibilityLabel={[
        label,
        isToday && t('plan.today'),
        count > 0 ? t('calendar.count', { count }) : t('calendar.nothing'),
        ...events.map(({ activity }) => activity.title),
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={onPress}
      className="flex-1 active:opacity-60"
      style={{ paddingHorizontal: GAP / 2, paddingBottom: GAP }}
    >
      <View
        className={`flex-1 overflow-hidden rounded-[18px] ${isSelected ? 'bg-selected' : isOtherMonth ? 'bg-surface/40' : 'bg-surface/75'}`}
      >
        {photo ? <PhotoFill uri={photo.uri} shade="top" isFaded={isPast || isOtherMonth} /> : null}
        <View
          className="flex-row items-center justify-center"
          style={{ height: NUMBER_HEIGHT * scale }}
        >
          {/* Today is easy to miss on a photo, so it gets its own background there. */}
          <Text
            variant="label"
            className={photo && isToday ? 'rounded-full bg-shade-accent px-1' : ''}
            tone={
              photo
                ? isToday
                  ? 'on-shade-accent'
                  : 'on-shade'
                : isToday
                  ? 'accent'
                  : isOtherMonth
                    ? 'muted'
                    : 'ink'
            }
            maxFontSizeMultiplier={MAX_TEXT}
          >
            {Number(day.slice(8))}
          </Text>
          {hidden > 0 ? (
            <Text
              variant="caption"
              tone={photo ? 'on-shade' : 'muted'}
              maxFontSizeMultiplier={1}
              className="absolute right-1.5 top-0"
              style={{ fontSize: 10 }}
            >
              {`+${hidden}`}
            </Text>
          ) : null}
        </View>
        <View className="flex-1 flex-row items-end justify-center gap-[3px] pb-1">
          {Array.from({ length: Math.min(dots, MAX_DOTS) }, (_, index) => (
            <View
              key={index}
              className="rounded-full"
              style={{
                width: DOT,
                height: DOT,
                backgroundColor: themeColors[photo ? 'on-shade' : 'ink-muted'],
                opacity: isOtherMonth || isPast ? 0.35 : 0.7,
              }}
            />
          ))}
        </View>
        {isSelected ? (
          <View
            pointerEvents="none"
            className="absolute inset-0 rounded-[18px] border-2 border-accent"
          />
        ) : null}
      </View>
    </Pressable>
  );
}

type MonthBarProps = ItemContext & {
  bar: Bar;
  isPast: boolean;
  style: { top: number; height: number; left: number; width: number };
};

/** An event, or a trip across its days. A tap goes to the day behind it. */
function MonthBar({ bar, isPast, style, ...context }: MonthBarProps) {
  const { fill, icon, isOutline } = useItemLook(bar.item, context);
  const themeColors = useThemeColors();
  const color = isOutline ? fill : themeColors['on-category'];
  // On one day, there is only room for the start of the name.
  const isNarrow = bar.first === bar.last;
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      className={`absolute flex-row items-center gap-1 overflow-hidden ${isNarrow ? 'px-[3px]' : 'px-1.5'} ${bar.isFromBefore ? '' : 'rounded-l-lg'} ${bar.isToNext ? '' : 'rounded-r-lg'} ${isOutline ? 'border bg-canvas' : ''}`}
      style={[
        style,
        isOutline ? { borderColor: fill } : { backgroundColor: fill },
        { opacity: isPast ? 0.7 : 1 },
      ]}
    >
      {isNarrow ? null : <Ionicons name={icon} size={11} color={color} />}
      <Text
        variant="caption"
        numberOfLines={1}
        ellipsizeMode={isNarrow ? 'clip' : 'tail'}
        maxFontSizeMultiplier={MAX_TEXT}
        className="shrink"
        style={{ fontSize: 11, lineHeight: 17, color }}
      >
        {bar.item.activity.title}
      </Text>
    </View>
  );
}

type DayCardProps = ItemContext & {
  date: string;
  today: string;
  items: CalendarItem[];
  onOpen: () => void;
};

/** The activities of the chosen day. */
function DayCard({ date, today, items, onOpen, ...context }: DayCardProps) {
  const { t, language } = useI18n();
  const themeColors = useThemeColors();
  const describeCount = useDescribeCount();
  const name = formatLongDay(date, today, language).full;
  const count = items.length > 0 ? describeCount(countOf(items)) : t('calendar.nothing');
  return (
    <View className="mt-2 rounded-card bg-surface pb-2">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${count}`}
        onPress={onOpen}
        className="min-h-[60px] flex-row items-center gap-3 px-4 py-2 active:opacity-60"
      >
        <View className="flex-1">
          <Text variant="strong">{name}</Text>
          <Text variant="detail">{count}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={themeColors['ink-muted']} />
      </Pressable>
      {items.map((item) => (
        <DayCardRow key={item.activity.id} item={item} date={date} {...context} />
      ))}
    </View>
  );
}

function DayCardRow({
  item,
  date,
  ...context
}: ItemContext & { item: CalendarItem; date: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const { activity } = item;
  const themeColors = useThemeColors();
  const { detail, photo } = useItemLook(item, context);
  const category = context.categories.get(activity.categoryId);
  const time = item.isLong ? t('plan.dayOf', dayOfLong(item, date)) : timeOf(item.start);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${activity.title}, ${context.describe(item, date).text}`}
      onPress={() => router.push({ pathname: '/activity/[id]', params: { id: activity.id } })}
      className="min-h-[54px] flex-row items-center gap-3.5 px-4 py-1.5 active:opacity-60"
    >
      {photo ? (
        <View className="h-10 w-10 overflow-hidden rounded-[13px]">
          <Image source={photo.uri} contentFit="cover" style={{ width: 40, height: 40 }} />
        </View>
      ) : (
        <CategoryBadge
          icon={activity.icon ?? category?.icon}
          color={activity.color ?? category?.color}
          isHollow={detail.isHollow}
          size="small"
        />
      )}
      <Text tone={detail.isFaded ? 'muted' : 'ink'} numberOfLines={1} className="flex-1">
        {activity.title}
      </Text>
      {activity.status === 'completed' ? (
        <Ionicons name="checkmark-circle" size={18} color={themeColors.accent} />
      ) : null}
      <Text
        variant="label"
        // Red needs a word that explains it.
        tone={detail.state ? detail.tone : undefined}
        numberOfLines={1}
        className="max-w-[50%]"
      >
        {[detail.state, time].filter(Boolean).join(' · ')}
      </Text>
    </Pressable>
  );
}
