import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef } from 'react';
import { FlatList, Pressable, useWindowDimensions, View } from 'react-native';

import { SlidingPill } from '@/components/ui/motion';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { formatDay, formatWeekday } from '@/utils/format-date';

import { datesOnPage, WEEK_PAGES, type DayMark } from './week-pages';

const DOTS = 3;
/** Seven days have to fit beside each other, so their text grows only a little. */
const MAX_TEXT = 1.15;

type WeekStripProps = {
  /** The first date of a week, that all pages are counted from. */
  start: string;
  page: number;
  onChangePage: (page: number) => void;
  selected: string;
  today: string;
  markOfDate: (date: string) => DayMark;
  onSelect: (date: string) => void;
};

/** The days of a week. Swiping shows other weeks, and tapping a day chooses it. */
export function WeekStrip({ page, onChangePage, ...week }: WeekStripProps) {
  const { width } = useWindowDimensions();
  const list = useRef<FlatList<number>>(null);
  const visible = useRef(page);

  useEffect(() => {
    if (visible.current === page) return;
    visible.current = page;
    list.current?.scrollToIndex({ index: page, animated: true });
  }, [page]);

  return (
    <FlatList
      // A new list for a new width, because its pages are as wide as the screen.
      key={width}
      ref={list}
      horizontal
      pagingEnabled
      showsHorizontalScrollIndicator={false}
      data={WEEK_PAGES}
      keyExtractor={String}
      initialScrollIndex={page}
      getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
      initialNumToRender={1}
      maxToRenderPerBatch={2}
      windowSize={3}
      onMomentumScrollEnd={({ nativeEvent }) => {
        const next = Math.round(nativeEvent.contentOffset.x / width);
        visible.current = next;
        onChangePage(next);
      }}
      renderItem={({ item }) => <Week page={item} width={width} {...week} />}
    />
  );
}

type WeekProps = Omit<WeekStripProps, 'onChangePage'> & { width: number };

function Week({ page, width, start, selected, today, markOfDate, onSelect }: WeekProps) {
  const themeColors = useThemeColors();
  const dates = datesOnPage(page, start);
  const index = dates.indexOf(selected);
  return (
    <View className="px-3 pb-2" style={{ width }}>
      <View className="flex-row">
        <View pointerEvents="none" className="absolute inset-0 flex-row">
          {dates.map((date) => (
            <View key={date} className="flex-1 px-[2.5px]">
              <View className="flex-1 rounded-card bg-surface/75" />
            </View>
          ))}
        </View>
        {index >= 0 ? (
          <SlidingPill index={index} count={7} color={themeColors.accent} inset={2.5} radius={24} />
        ) : null}
        {dates.map((date) => (
          <Day
            key={date}
            date={date}
            today={today}
            isSelected={date === selected}
            mark={markOfDate(date)}
            onPress={() => onSelect(date)}
          />
        ))}
      </View>
    </View>
  );
}

type DayProps = {
  date: string;
  today: string;
  isSelected: boolean;
  mark: DayMark;
  onPress: () => void;
};

function Day({ date, today, isSelected, mark, onPress }: DayProps) {
  const { t, language } = useI18n();
  const themeColors = useThemeColors();
  const isToday = date === today;
  const tone = isSelected ? 'on-accent' : isToday ? 'accent' : undefined;
  const color = themeColors[isSelected ? 'on-accent' : isToday ? 'accent' : 'ink-muted'];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
      accessibilityLabel={[
        formatDay(date, today, language),
        isToday && t('plan.today'),
        mark.isDone
          ? t('calendar.completed')
          : mark.left > 0
            ? t('calendar.count', { count: mark.left })
            : t('calendar.nothing'),
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={onPress}
      className="min-h-[78px] flex-1 items-center justify-center active:opacity-60"
    >
      <Text variant="caption" tone={tone} numberOfLines={1} maxFontSizeMultiplier={MAX_TEXT}>
        {formatWeekday(date, language)}
      </Text>
      <Text variant="strong" tone={tone} maxFontSizeMultiplier={MAX_TEXT}>
        {Number(date.slice(8))}
      </Text>
      <View className="h-3.5 flex-row items-center gap-[3px]">
        {mark.isDone ? (
          <Ionicons
            name="checkmark"
            size={14}
            color={themeColors[isSelected ? 'on-accent' : 'accent']}
            accessible={false}
          />
        ) : (
          Array.from({ length: Math.min(mark.left, DOTS) }, (_, index) => (
            <View
              key={index}
              className="h-[5px] w-[5px] rounded-full"
              style={{ backgroundColor: color }}
            />
          ))
        )}
      </View>
    </Pressable>
  );
}
