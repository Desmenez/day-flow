import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Glide, SoftSwap } from '@/components/ui/motion';
import { Text } from '@/components/ui/text';
import { CategoryBadge } from '@/features/templates/category-badge';
import type { LabelledCategory } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';
import { timeOf, toWallTime } from '@/utils/wall-time';

import { foldedOf, timeOfGroup, type Timed } from './same-time';

const SHOWN = 2;
const BADGES = 3;

type SameTimeBoxProps = {
  /** Two or more activities, in time order. */
  group: readonly Timed[];
  categories: ReadonlyMap<string, LabelledCategory>;
  renderRow: (entry: Timed) => ReactNode;
};

/** Activities that share time, in one box on the line of the day. A long list is folded. */
export function SameTimeBox({ group, categories, renderRow }: SameTimeBoxProps) {
  const { t } = useI18n();
  const themeColors = useThemeColors();
  const timeZone = useTimeZone();
  const { start, end } = timeOfGroup(group);
  const time = [start, end].map((moment) => timeOf(toWallTime(moment, timeZone))).join('–');
  return (
    <Glide style={{ marginHorizontal: 10, marginVertical: 6 }}>
      <View className="rounded-card bg-surface pb-1.5 pt-3">
        <View className="flex-row items-center gap-2 px-4 pb-1">
          <Ionicons name="git-compare" size={18} color={themeColors.notice} accessible={false} />
          <Text variant="label" tone="notice" className="flex-1">
            {group.length === 2
              ? t('today.sameTime', { time })
              : t('today.overlapping', { count: group.length, time })}
          </Text>
        </View>
        {/* The badges stay in line with those outside the box. */}
        <View className="-mx-2.5">
          <FoldedRows
            entries={group}
            shown={SHOWN}
            categories={categories}
            renderRow={renderRow}
            isJoined
          />
        </View>
      </View>
    </Glide>
  );
}

type FoldedRowsProps = Omit<SameTimeBoxProps, 'group'> & {
  entries: readonly Timed[];
  /** How many are always visible. */
  shown: number;
  /** Draws a line from badge to badge. */
  isJoined?: boolean;
  tone?: 'ink' | 'on-next' | 'on-shade';
};

/** The first of these activities, and a button for the others. */
export function FoldedRows({
  entries,
  shown,
  categories,
  renderRow,
  isJoined = false,
  tone = 'ink',
}: FoldedRowsProps) {
  const { t } = useI18n();
  const themeColors = useThemeColors();
  const timeZone = useTimeZone();
  const [isOpen, setIsOpen] = useState(false);
  const folded = foldedOf(entries.length, shown);
  const visible = entries.slice(0, entries.length - folded);
  const hidden = entries.slice(entries.length - folded);

  const times = hidden.map(({ moments }) => timeOf(toWallTime(moments.start, timeZone)));
  const [time = ''] = times;
  const more = t(times.every((other) => other === time) ? 'today.moreAt' : 'today.moreFrom', {
    count: folded,
    time,
  });

  return (
    <>
      <View>
        {isJoined ? (
          <View className="absolute bottom-8 left-gutter top-8 ml-[21px] w-2.5 bg-line" />
        ) : null}
        {visible.map(renderRow)}
        {isOpen && folded > 0 ? <SoftSwap>{hidden.map(renderRow)}</SoftSwap> : null}
      </View>
      {folded > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: isOpen }}
          onPress={() => setIsOpen(!isOpen)}
          className={`min-h-touch flex-row items-center gap-3 py-1 active:opacity-60 ${isJoined ? 'px-gutter' : 'px-3'}`}
        >
          {isOpen ? null : (
            <View className="flex-row">
              {hidden.slice(0, BADGES).map(({ activity }, index) => {
                const category = categories.get(activity.categoryId);
                return (
                  <View key={activity.id} className={index > 0 ? '-ml-3' : ''}>
                    <CategoryBadge
                      icon={activity.icon ?? category?.icon}
                      color={activity.color ?? category?.color}
                      size="small"
                    />
                  </View>
                );
              })}
            </View>
          )}
          <Text variant="strong" tone={tone} className="flex-1">
            {isOpen ? t('common.less') : more}
          </Text>
          <Ionicons
            name={isOpen ? 'chevron-up' : 'chevron-down'}
            size={20}
            color={themeColors[tone]}
            accessible={false}
          />
        </Pressable>
      ) : null}
    </>
  );
}
