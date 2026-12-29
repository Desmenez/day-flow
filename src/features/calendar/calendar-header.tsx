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
  subtitle: string;
  view: CalendarView;
  date: string;
  onChangeView: (view: CalendarView) => void;
  onChangeDate: (date: string) => void;
  onStep: (direction: 1 | -1) => void;
};

export function CalendarHeader({
  title,
  subtitle,
  view,
  date,
  onChangeView,
  onChangeDate,
  onStep,
}: CalendarHeaderProps) {
  const { t } = useI18n();
  const themeColors = useThemeColors();
  const [isPicking, setIsPicking] = useState(false);

  return (
    <View className="gap-2.5 px-3.5 pb-2.5 pt-2">
      <View className="flex-row items-center gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${title}, ${subtitle}`}
          accessibilityHint={t('calendar.goToDate')}
          onPress={() => setIsPicking(true)}
          className="min-h-touch flex-1 pl-1.5 active:opacity-60"
        >
          <View className="flex-row items-center gap-2">
            <Text
              variant="heading"
              accessibilityLiveRegion="polite"
              numberOfLines={1}
              adjustsFontSizeToFit
              className="shrink"
            >
              {title}
            </Text>
            <Ionicons
              name="chevron-down"
              size={18}
              color={themeColors['ink-muted']}
              accessible={false}
            />
          </View>
          <Text variant="detail" numberOfLines={1}>
            {subtitle}
          </Text>
        </Pressable>
        <View className="flex-row rounded-full bg-surface">
          <StepButton
            icon="chevron-back"
            label={t('calendar.previous')}
            onPress={() => onStep(-1)}
          />
          <StepButton icon="chevron-forward" label={t('calendar.next')} onPress={() => onStep(1)} />
        </View>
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
