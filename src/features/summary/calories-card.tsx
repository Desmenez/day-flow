import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import { gradient, stop } from '@/components/ui/gradients';
import { useCountUp } from '@/components/ui/motion';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { formatNumber } from '@/utils/format-number';

import { DayBars } from './day-bars';
import { sumOf, type Totals } from './summary';

type CaloriesCardProps = {
  dates: string[];
  totals: Totals;
  /** All of them together, instead of those of one day. */
  isSum?: boolean;
  /** Whether it is on the screen. Its number and bars wait for that. */
  isSeen?: boolean;
};

/** The calories of what was eaten, on the bright card that Today has for what comes next. */
export function CaloriesCard({ dates, totals, isSum = false, isSeen = true }: CaloriesCardProps) {
  const { t } = useI18n();
  const themeColors = useThemeColors();
  const { energy, withoutEnergy } = totals;
  const sum = sumOf(energy);
  // Days on which nothing was written down would make the average too low.
  const amount = isSum ? sum : sum / Math.max(1, energy.filter((value) => value > 0).length);
  const shown = useCountUp(isSeen ? amount : 0);
  const unit = t(isSum ? 'summary.kcalInAll' : 'summary.kcalADay');
  const note =
    withoutEnergy === 1
      ? t('summary.withoutCalories.one')
      : withoutEnergy > 0
        ? t('summary.withoutCalories', { count: withoutEnergy })
        : '';
  if (sum === 0) {
    return note ? (
      <View className="mx-4 mt-3 flex-row items-center gap-3 rounded-card bg-surface p-4">
        <Ionicons name="flame" size={22} color={themeColors['ink-muted']} accessible={false} />
        <Text variant="detail" className="flex-1">
          {`${note}. ${t('summary.askForCalories')}`}
        </Text>
      </View>
    ) : null;
  }

  return (
    <View
      className="mx-4 mt-3 gap-2 rounded-[32px] bg-next p-5 pb-4"
      style={[
        gradient(
          `linear-gradient(135deg, ${stop(themeColors.next, 1, 0)}, ${stop(themeColors['next-end'], 1, 100)})`,
        ),
        { boxShadow: `0 10px 32px ${stop(themeColors['next-end'], 0.3, 0).split(' ')[0]}` },
      ]}
    >
      <View className="flex-row items-start justify-between">
        <View
          className="flex-1"
          accessible
          accessibilityLabel={`${t('summary.calories')}: ${formatNumber(amount)} ${unit}`}
        >
          <Text variant="strong" tone="on-next">
            {t('summary.calories')}
          </Text>
          <View className="flex-row flex-wrap items-baseline gap-x-2">
            <Text variant="display" tone="on-next">
              {formatNumber(shown)}
            </Text>
            <Text variant="strong" tone="on-next">
              {unit}
            </Text>
          </View>
        </View>
        <View className="h-11 w-11 items-center justify-center rounded-full bg-on-next/15">
          <Ionicons name="flame" size={24} color={themeColors['on-next']} accessible={false} />
        </View>
      </View>
      <DayBars
        dates={dates}
        values={energy}
        color={themeColors['next-button']}
        emptyColor={`${themeColors['on-next']}33`}
        tone="on-next"
        height={isSum ? 110 : 76}
        isSeen={isSeen}
        describe={(value) => `${formatNumber(value)} kcal`}
      />
      {note ? (
        <Text variant="detail" tone="on-next">
          {note}
        </Text>
      ) : null}
    </View>
  );
}
