import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { DateTimeDialog } from '@/components/ui/date-time-dialog';
import { SoftSwap } from '@/components/ui/motion';
import { OptionRow } from '@/components/ui/option-row';
import { Stepper } from '@/components/ui/stepper';
import { Text } from '@/components/ui/text';
import type { Repeat } from '@/db/repositories/occurrences';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { readFirstWeekday } from '@/utils/first-weekday';
import {
  MAX_INTERVAL,
  movePattern,
  patternFor,
  type Pattern,
  type RepeatUnit,
  type Weekday,
} from '@/utils/recurrence';
import { dateOf, toWallTime } from '@/utils/wall-time';

import {
  describeInterval,
  describeRepeat,
  shortWeekday,
  usesLastDay,
  weekdayName,
} from './describe-repeat';
import { firstOf, isLong, type PlanChoice } from './plan';
import { useDescribePlan } from './use-describe-plan';

type RepeatFieldsProps = {
  choice: PlanChoice;
  onChange: (choice: PlanChoice) => void;
  /** Changing a repeat, where the dates have no field of their own. */
  isExisting: boolean;
};

/** Whether something is chosen that only "More" shows. */
const isRare = ({ pattern, endDate }: Repeat): boolean =>
  pattern.interval > 1 || pattern.unit === 'year' || endDate !== null;

/** A list of how often an activity can repeat. What is rarely needed is below "More". */
export function RepeatFields({ choice, onChange, isExisting }: RepeatFieldsProps) {
  const { plan, repeat } = choice;
  const { t, language } = useI18n();
  const colors = useThemeColors();
  const { now, describeDay } = useDescribePlan();
  const [picking, setPicking] = useState<'day' | 'end'>();
  const [showsMore, setShowsMore] = useState(repeat !== null && isRare(repeat));

  if (isLong(plan) && !repeat) return <Text>{t('plan.longNoRepeat')}</Text>;

  const pattern = repeat?.pattern;
  const endDate = repeat?.endDate ?? null;
  const date = dateOf(plan.start);
  const today = dateOf(toWallTime(now, plan.timeZone));
  const firstDate = dateOf(firstOf(choice, now).start);
  const change = (changed: Repeat | null) => onChange({ ...choice, repeat: changed });
  const setPattern = (changed: Pattern) => change({ pattern: changed, endDate });
  const choose = (unit: RepeatUnit, interval = 1) => {
    // Chosen weekdays stay when only the number of weeks changes.
    setPattern(
      pattern?.unit === unit ? { ...pattern, interval } : patternFor(unit, date, interval),
    );
  };

  const isChosen = (unit: RepeatUnit, interval = 1) =>
    pattern?.unit === unit && pattern.interval === interval;
  const row = (unit: RepeatUnit) => (
    <OptionRow
      label={t(`repeat.every.${unit}`)}
      isSelected={isChosen(unit)}
      onPress={() => choose(unit)}
    />
  );
  const isOtherInterval = pattern !== undefined && pattern.interval > 1;
  const weekdays =
    pattern?.unit === 'week' ? (
      <Weekdays
        chosen={pattern.weekdays}
        onChange={(chosen) => setPattern({ ...pattern, weekdays: chosen })}
      />
    ) : null;

  return (
    <View className="gap-4">
      <View className="gap-1">
        {repeat ? (
          <Text variant="strong" tone="accent" accessibilityLiveRegion="polite">
            {describeRepeat(repeat, { t, language, today })}
          </Text>
        ) : null}
        {pattern && usesLastDay(pattern) ? (
          <Text variant="detail">{t('repeat.lastDay')}</Text>
        ) : null}
        {firstDate === date ? null : (
          <Text variant="detail">{t('repeat.first', { day: describeDay(firstDate) })}</Text>
        )}
        {endDate !== null && endDate < firstDate ? (
          <Text variant="label" tone="danger">
            {t('plan.error.noDates')}
          </Text>
        ) : null}
        {!repeat && isExisting ? (
          <Text variant="label" tone="danger" accessibilityLiveRegion="polite">
            {t('repeat.stops')}
          </Text>
        ) : null}
      </View>
      <View accessibilityRole="radiogroup">
        <OptionRow label={t('repeat.never')} isSelected={!repeat} onPress={() => change(null)} />
        {row('day')}
        <OptionRow
          label={t('repeat.chosenDays')}
          isSelected={isChosen('week')}
          onPress={() => choose('week')}
        />
        {isChosen('week') ? weekdays : null}
        {row('month')}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('repeat.choices')}, ${t('repeat.choices.detail')}`}
          accessibilityState={{ expanded: showsMore }}
          onPress={() => setShowsMore(!showsMore)}
          className="min-h-[52px] flex-row items-center gap-3 py-2 active:opacity-60"
        >
          <View className="flex-1">
            <Text>{t('repeat.choices')}</Text>
          </View>
          {showsMore ? null : isOtherInterval ? (
            <Text variant="strong" tone="accent">
              {describeInterval(pattern, t)}
            </Text>
          ) : (
            <Text variant="detail">{t('repeat.choices.detail')}</Text>
          )}
          <Ionicons
            name={showsMore ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={colors['ink-muted']}
            accessible={false}
          />
        </Pressable>
        {showsMore ? (
          <SoftSwap>
            <OptionRow
              label={t('repeat.everyFew.week', { count: 2 })}
              isSelected={isChosen('week', 2)}
              onPress={() => choose('week', 2)}
            />
            {isChosen('week', 2) ? weekdays : null}
            {row('year')}
          </SoftSwap>
        ) : null}
      </View>
      {showsMore && pattern ? (
        <>
          <Stepper
            label={t('repeat.title')}
            value={describeInterval(pattern, t)}
            lessLabel={t('repeat.less')}
            moreLabel={t('repeat.more')}
            onLess={
              pattern.interval > 1
                ? () => setPattern({ ...pattern, interval: pattern.interval - 1 })
                : undefined
            }
            onMore={
              pattern.interval < MAX_INTERVAL
                ? () => setPattern({ ...pattern, interval: pattern.interval + 1 })
                : undefined
            }
          />
          {pattern.unit === 'week' && pattern.interval > 2 ? weekdays : null}
          <View>
            <Text variant="label" className="mb-2">
              {t('repeat.ends')}
            </Text>
            <View className="flex-row flex-wrap gap-2">
              <Chip
                label={t('repeat.endsNever')}
                selected={endDate === null}
                onPress={() => change({ pattern, endDate: null })}
              />
              <Chip
                label={endDate ? describeDay(endDate) : t('repeat.endsOn')}
                selected={endDate !== null}
                onPress={() => setPicking('end')}
                icon={<Ionicons name="calendar-outline" size={16} color={colors.accent} />}
              />
            </View>
          </View>
        </>
      ) : null}
      {isExisting && (pattern?.unit === 'month' || pattern?.unit === 'year') ? (
        <View className="flex-row">
          <Chip label={t('repeat.changeDay')} selected={false} onPress={() => setPicking('day')} />
        </View>
      ) : null}

      {pattern && picking ? (
        <DateTimeDialog
          mode="date"
          value={picking === 'end' ? (endDate ?? firstDate) : firstDate}
          minimum={picking === 'end' ? firstDate : date}
          onPick={(picked) =>
            picking === 'end'
              ? change({ pattern, endDate: picked })
              : setPattern(movePattern(pattern, picked))
          }
          onClose={() => setPicking(undefined)}
        />
      ) : null}
    </View>
  );
}

type WeekdaysProps = { chosen: Weekday[]; onChange: (chosen: Weekday[]) => void };

/** Seven circles, in the order of the phone's week. */
function Weekdays({ chosen, onChange }: WeekdaysProps) {
  const { language } = useI18n();
  const all = Array.from(
    { length: 7 },
    // Android counts from Sunday, and patterns from Monday.
    (_, index) => (((readFirstWeekday() + 5 + index) % 7) + 1) as Weekday,
  );
  return (
    <View className="flex-row gap-1 border-b border-line py-3">
      {all.map((weekday) => {
        const isChosen = chosen.includes(weekday);
        const others = chosen.filter((other) => other !== weekday);
        return (
          <Pressable
            key={weekday}
            accessibilityRole="checkbox"
            accessibilityLabel={weekdayName(weekday, language)}
            accessibilityState={{ checked: isChosen }}
            onPress={() => {
              // The last one stays: a week without days would never repeat.
              if (isChosen && others.length === 0) return;
              onChange(isChosen ? others : [...others, weekday]);
            }}
            className={`h-touch flex-1 items-center justify-center rounded-full active:opacity-60 ${
              isChosen ? 'bg-accent' : 'bg-surface'
            }`}
          >
            <Text
              variant="label"
              tone={isChosen ? 'on-accent' : 'ink'}
              numberOfLines={1}
              maxFontSizeMultiplier={1.15}
            >
              {shortWeekday(weekday, language)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
