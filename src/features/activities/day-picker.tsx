import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { IconButton } from '@/components/ui/icon-button';
import { Text } from '@/components/ui/text';
import { monthWeeks } from '@/features/calendar/calendar';
import { useI18n } from '@/i18n/use-i18n';
import { readFirstWeekday } from '@/utils/first-weekday';
import { formatDay, formatMonth, formatWeekday } from '@/utils/format-date';
import { shiftDate } from '@/utils/wall-time';

/** No month has more. With as many each time, the arrows stay where they are. */
const WEEKS = 6;
const CIRCLE = 42;

type DayPickerProps = {
  /** The first and last day of the plan. The days between them are marked too. */
  first: string;
  last: string;
  /** Which month to begin with. */
  value: string;
  /** Earlier days can't be picked. */
  minimum: string;
  today: string;
  onPick: (date: string) => void;
};

/** One month, to pick a day. */
export function DayPicker({ first, last, value, minimum, today, onPick }: DayPickerProps) {
  const { t, language } = useI18n();
  const [month, setMonth] = useState(value.slice(0, 7));
  const weeks = monthWeeks(`${month}-01`, readFirstWeekday());
  const isFirstMonth = month <= minimum.slice(0, 7);
  /** Any day of the month before or after this one is enough to know it. */
  const move = (days: number) => setMonth(shiftDate(`${month}-01`, days).slice(0, 7));

  return (
    <View>
      <View className="flex-row items-center">
        <IconButton
          icon="chevron-back"
          label={t('calendar.previous')}
          isDisabled={isFirstMonth}
          onPress={() => move(-1)}
        />
        <Text variant="strong" accessibilityLiveRegion="polite" className="flex-1 text-center">
          {formatMonth(`${month}-01`, language)}
        </Text>
        <IconButton icon="chevron-forward" label={t('calendar.next')} onPress={() => move(31)} />
      </View>
      <View className="flex-row" importantForAccessibility="no-hide-descendants">
        {weeks[0]?.map((day) => (
          <Text
            key={day}
            variant="caption"
            maxFontSizeMultiplier={1.15}
            className="flex-1 pb-1 text-center"
          >
            {formatWeekday(day, language)}
          </Text>
        ))}
      </View>
      {Array.from({ length: WEEKS }, (_, index) => (
        <View key={index} className="h-touch flex-row">
          {weeks[index]?.map((day) => {
            if (day.slice(0, 7) !== month) return <View key={day} className="flex-1" />;
            const isEdge = day === first || day === last;
            const isPlanned = first <= day && day <= last;
            const isDisabled = day < minimum;
            return (
              <Pressable
                key={day}
                accessibilityRole="button"
                accessibilityLabel={formatDay(day, today, language)}
                accessibilityState={{ selected: isPlanned, disabled: isDisabled }}
                disabled={isDisabled}
                onPress={() => onPick(day)}
                className="flex-1 items-center justify-center active:opacity-60"
              >
                {isPlanned && first !== last ? (
                  <View
                    className="absolute bg-selected"
                    style={{
                      height: CIRCLE,
                      left: day === first ? '50%' : 0,
                      right: day === last ? '50%' : 0,
                    }}
                  />
                ) : null}
                <View
                  className={`items-center justify-center rounded-full ${isEdge ? 'bg-accent' : ''}`}
                  style={{ width: CIRCLE, height: CIRCLE }}
                >
                  <Text
                    variant={isEdge || day === today ? 'strong' : 'body'}
                    tone={
                      isEdge ? 'on-accent' : day === today ? 'accent' : isDisabled ? 'muted' : 'ink'
                    }
                    maxFontSizeMultiplier={1.15}
                    className={isDisabled ? 'opacity-50' : ''}
                  >
                    {Number(day.slice(8))}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
