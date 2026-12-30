import { View } from 'react-native';

import { IconButton } from '@/components/ui/icon-button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Text } from '@/components/ui/text';
import { isSamePeriod, step } from '@/features/calendar/calendar';
import { useI18n } from '@/i18n/use-i18n';
import { readFirstWeekday } from '@/utils/first-weekday';

import { PERIODS, type Period } from './summary';
import { useDescribePeriod } from './use-describe-period';

type PeriodBarProps = {
  period: Period;
  date: string;
  today: string;
  onChange: (period: Period, date: string) => void;
};

/** Chooses a week or a month, and goes to the one before or after it. */
export function PeriodBar({ period, date, today, onChange }: PeriodBarProps) {
  const { t } = useI18n();
  const describe = useDescribePeriod();
  const firstWeekday = readFirstWeekday();
  const isLast = isSamePeriod(period, date, today, firstWeekday) || date > today;
  const go = (direction: 1 | -1) => onChange(period, step(period, date, direction, firstWeekday));
  return (
    // With large letters, the dates go below.
    <View className="flex-row flex-wrap items-center justify-between px-gutter pt-3">
      <View className="w-[136px]">
        <SegmentedControl
          options={PERIODS.map((value) => ({ value, label: t(`calendar.view.${value}`) }))}
          value={period}
          // The week of the last day of a month that was looked at would be a surprise.
          onChange={(next) => onChange(next, isLast ? today : date)}
        />
      </View>
      {/* The arrows keep their places, or quick taps would miss them after a short month. */}
      <View className="-mr-3 min-w-[208px] flex-1 flex-row items-center justify-between">
        <IconButton icon="chevron-back" label={t('calendar.previous')} onPress={() => go(-1)} />
        <Text
          variant="strong"
          accessibilityLiveRegion="polite"
          className="-mx-2 flex-1 text-center"
        >
          {describe(period, date, today)}
        </Text>
        <IconButton
          icon="chevron-forward"
          label={t('calendar.next')}
          isDisabled={isLast}
          onPress={() => go(1)}
        />
      </View>
    </View>
  );
}
