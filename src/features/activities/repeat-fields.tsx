import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ComponentProps } from 'react';
import { Pressable, View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { DateTimeDialog } from '@/components/ui/date-time-dialog';
import { Text } from '@/components/ui/text';
import type { Repeat } from '@/db/repositories/occurrences';
import { readFirstWeekday } from '@/utils/first-weekday';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import {
  MAX_INTERVAL,
  movePattern,
  patternFor,
  type Pattern,
  type RepeatUnit,
  type Weekday,
} from '@/utils/recurrence';

import { describeInterval, describeRepeat, usesLastDay, weekdayName } from './describe-repeat';
import { useDescribePlan } from './use-describe-plan';

const UNITS: RepeatUnit[] = ['day', 'week', 'month', 'year'];

type RepeatFieldsProps = {
  value: Repeat | null;
  onChange: (repeat: Repeat | null) => void;
  /** The chosen date, which a new pattern starts from. */
  date: string;
  /** The date it really starts on: the first that fits the pattern. */
  firstDate: string;
  today: string;
  /** Changing a repeat, where the dates have no field of their own. */
  isExisting: boolean;
};

/** Chooses whether an activity repeats, how often, and until when. */
export function RepeatFields({
  value,
  onChange,
  date,
  firstDate,
  today,
  isExisting,
}: RepeatFieldsProps) {
  const { t, language } = useI18n();
  const { describeDay } = useDescribePlan();
  const [picking, setPicking] = useState<'day' | 'end'>();
  const pattern = value?.pattern;
  const endDate = value?.endDate ?? null;
  const summary = value && describeRepeat(value, { t, language, today });
  const setPattern = (changed: Pattern) => onChange({ pattern: changed, endDate });

  const weekdays = Array.from(
    { length: 7 },
    // Android counts from Sunday, and patterns from Monday.
    (_, index) => (((readFirstWeekday() + 5 + index) % 7) + 1) as Weekday,
  );
  const toggleWeekday = (weekday: Weekday) => {
    if (pattern?.unit !== 'week') return;
    const others = pattern.weekdays.filter((chosen) => chosen !== weekday);
    const isChosen = others.length < pattern.weekdays.length;
    // The last one stays: a week without days would never repeat.
    if (isChosen && others.length === 0) return;
    setPattern({ ...pattern, weekdays: isChosen ? others : [...others, weekday] });
  };

  return (
    <View className="gap-4">
      <View>
        <Text variant="label" className="mb-2">
          {t('repeat.title')}
        </Text>
        <View className="flex-row flex-wrap gap-2">
          <Chip label={t('repeat.never')} selected={!value} onPress={() => onChange(null)} />
          {UNITS.map((unit) => (
            <Chip
              key={unit}
              label={t(`repeat.unit.${unit}`)}
              selected={pattern?.unit === unit}
              onPress={() => pattern?.unit !== unit && setPattern(patternFor(unit, date))}
            />
          ))}
        </View>
        {!value && isExisting ? (
          <Text variant="label" tone="danger" accessibilityLiveRegion="polite" className="mt-2">
            {t('repeat.stops')}
          </Text>
        ) : null}
      </View>

      {pattern ? (
        <>
          <View className="flex-row items-center gap-2">
            <StepButton
              icon="remove"
              label={t('repeat.less')}
              disabled={pattern.interval <= 1}
              onPress={() => setPattern({ ...pattern, interval: pattern.interval - 1 })}
            />
            <Text variant="strong" accessibilityLiveRegion="polite" className="flex-1 text-center">
              {describeInterval(pattern, t)}
            </Text>
            <StepButton
              icon="add"
              label={t('repeat.more')}
              disabled={pattern.interval >= MAX_INTERVAL}
              onPress={() => setPattern({ ...pattern, interval: pattern.interval + 1 })}
            />
          </View>
          {pattern.unit === 'week' ? (
            <View className="flex-row flex-wrap gap-2">
              {weekdays.map((weekday) => (
                <Chip
                  key={weekday}
                  label={weekdayName(weekday, language)}
                  selected={pattern.weekdays.includes(weekday)}
                  onPress={() => toggleWeekday(weekday)}
                />
              ))}
            </View>
          ) : null}
          {isExisting && (pattern.unit === 'month' || pattern.unit === 'year') ? (
            <View className="flex-row">
              <Chip
                label={t('repeat.changeDay')}
                selected={false}
                onPress={() => setPicking('day')}
              />
            </View>
          ) : null}
          <View className="gap-1">
            {/* "Every day" is already said between the buttons. */}
            {summary === describeInterval(pattern, t) ? null : <Text>{summary}</Text>}
            {usesLastDay(pattern) ? <Text variant="detail">{t('repeat.lastDay')}</Text> : null}
            {firstDate !== date ? (
              <Text variant="detail" accessibilityLiveRegion="polite">
                {t('repeat.first', { day: describeDay(firstDate) })}
              </Text>
            ) : null}
          </View>
          <View>
            <Text variant="label" className="mb-2">
              {t('repeat.ends')}
            </Text>
            <View className="flex-row flex-wrap gap-2">
              <Chip
                label={t('repeat.endsNever')}
                selected={!endDate}
                onPress={() => onChange({ pattern, endDate: null })}
              />
              <Chip
                label={endDate ? describeDay(endDate) : t('repeat.endsOn')}
                selected={endDate !== null}
                onPress={() => setPicking('end')}
              />
            </View>
          </View>
        </>
      ) : null}

      {pattern && picking ? (
        <DateTimeDialog
          mode="date"
          value={picking === 'end' ? (endDate ?? firstDate) : firstDate}
          minimum={picking === 'end' ? firstDate : date}
          onPick={(picked) =>
            picking === 'end'
              ? onChange({ pattern, endDate: picked })
              : setPattern(movePattern(pattern, picked))
          }
          onClose={() => setPicking(undefined)}
        />
      ) : null}
    </View>
  );
}

type StepButtonProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  disabled: boolean;
  onPress: () => void;
};

function StepButton({ icon, label, disabled, onPress }: StepButtonProps) {
  const themeColors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`h-touch w-touch items-center justify-center rounded-full border border-line bg-surface active:opacity-60 ${
        disabled ? 'opacity-40' : ''
      }`}
    >
      <Ionicons name={icon} size={22} color={themeColors.accent} accessible={false} />
    </Pressable>
  );
}
