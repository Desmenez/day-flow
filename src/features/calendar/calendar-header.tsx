import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ComponentProps } from 'react';
import { Pressable, View } from 'react-native';

import { DateTimeDialog } from '@/components/ui/date-time-dialog';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import { CALENDAR_VIEWS, type CalendarView } from './calendar';

type CalendarHeaderProps = {
  /** The day, week or month on screen. */
  title: string;
  view: CalendarView;
  date: string;
  onChangeView: (view: CalendarView) => void;
  onChangeDate: (date: string) => void;
  onStep: (direction: 1 | -1) => void;
  onToday: () => void;
};

export function CalendarHeader({
  title,
  view,
  date,
  onChangeView,
  onChangeDate,
  onStep,
  onToday,
}: CalendarHeaderProps) {
  const { t } = useI18n();
  const themeColors = useThemeColors();
  const [isPicking, setIsPicking] = useState(false);

  return (
    <View className="px-gutter pb-2 pt-2">
      <View className="flex-row items-center">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={title}
          accessibilityHint={t('calendar.goToDate')}
          onPress={() => setIsPicking(true)}
          className="min-h-touch flex-1 flex-row items-center gap-1 active:opacity-60"
        >
          <Text variant="title" accessibilityLiveRegion="polite" className="shrink">
            {title}
          </Text>
          <Ionicons
            name="chevron-down"
            size={18}
            color={themeColors['ink-muted']}
            accessible={false}
          />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onToday}
          className="min-h-touch justify-center px-2 active:opacity-60"
        >
          <Text variant="label" tone="accent">
            {t('tabs.today')}
          </Text>
        </Pressable>
        <StepButton icon="chevron-back" label={t('calendar.previous')} onPress={() => onStep(-1)} />
        <StepButton icon="chevron-forward" label={t('calendar.next')} onPress={() => onStep(1)} />
      </View>
      <SegmentedControl
        options={CALENDAR_VIEWS.map((value) => ({ value, label: t(`calendar.view.${value}`) }))}
        value={view}
        onChange={onChangeView}
      />
      {isPicking ? (
        <DateTimeDialog
          mode="date"
          value={date}
          onPick={onChangeDate}
          onClose={() => setIsPicking(false)}
        />
      ) : null}
    </View>
  );
}

type StepButtonProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
};

function StepButton({ icon, label, onPress }: StepButtonProps) {
  const themeColors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="h-touch w-touch items-center justify-center active:opacity-60"
    >
      <Ionicons name={icon} size={22} color={themeColors.ink} accessible={false} />
    </Pressable>
  );
}
