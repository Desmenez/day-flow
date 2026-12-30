import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, Switch, View } from 'react-native';

import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { isEventChoice, type PlanChoice, type PlanTarget } from '@/features/activities/plan';
import { useDescribePlan } from '@/features/activities/use-describe-plan';
import { EventStar } from '@/features/events/event-chip';
import { describeReminderChoice, reminderIcon } from '@/features/reminders/reminders';
import type { CategoryChoice } from '@/features/templates/category-choice';
import { useDescribeCategories } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

type MoreSheetProps = {
  /** Empty if the time can't be changed. */
  choice: PlanChoice | undefined;
  target: PlanTarget;
  categories: CategoryChoice;
  onChange: (choice: PlanChoice) => void;
  /** Opens a window of its own, in the place of this one. */
  onOpen: (kind: 'reminder' | 'repeat' | 'category') => void;
  onOpenCover: () => void;
  onOpenText: () => void;
  onClose: () => void;
};

/** What an activity can have besides its time and its parts, and most don't need. */
export function MoreSheet({
  choice,
  target,
  categories,
  onChange,
  onOpen,
  onOpenCover,
  onOpenText,
  onClose,
}: MoreSheetProps) {
  const { t } = useI18n();
  const { text } = useDescribeCategories()(categories);
  return (
    <Sheet title={t('own.more')} onClose={onClose}>
      <View className="-mt-2">
        {choice ? <TimeRows {...{ choice, target, onChange, onOpen }} /> : null}
        <Row
          icon="shapes-outline"
          label={t('editor.field.category')}
          value={text}
          onPress={() => onOpen('category')}
        />
        <Row icon="camera-outline" label={t('photo.cover')} onPress={onOpenCover} />
        <Row icon="code-slash-outline" label={t('editor.asFile')} onPress={onOpenText} />
      </View>
    </Sheet>
  );
}

type TimeRowsProps = Pick<MoreSheetProps, 'target' | 'onChange' | 'onOpen'> & {
  choice: PlanChoice;
};

function TimeRows({ choice, target, onChange, onOpen }: TimeRowsProps) {
  const { t } = useI18n();
  const colors = useThemeColors();
  const { describeRepeat } = useDescribePlan();
  const { reminder, isAlarm, repeat, plan } = choice;
  const isEvent = isEventChoice(choice);
  return (
    <>
      <Row
        icon={reminderIcon(reminder, isAlarm)}
        label={t('reminder.title')}
        value={describeReminderChoice(reminder, isAlarm, t)}
        onPress={() => onOpen('reminder')}
      />
      {target === 'date' ? null : (
        <Row
          icon="repeat"
          label={t('repeat.title')}
          value={repeat ? describeRepeat(repeat, plan.timeZone) : t('repeat.never')}
          onPress={() => onOpen('repeat')}
        />
      )}
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: isEvent }}
        accessibilityLabel={`${t('event.title')}. ${t('own.more.event')}`}
        onPress={() => onChange({ ...choice, isEvent: !isEvent })}
        className={ROW}
      >
        <View className="w-6 items-center">
          <EventStar isOn={isEvent} size={22} />
        </View>
        <View className="flex-1">
          <Text>{t('event.title')}</Text>
          <Text variant="detail">{t('own.more.event')}</Text>
        </View>
        {/* The row handles taps, so the switch only shows the state. */}
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
          <Switch
            value={isEvent}
            trackColor={{ false: colors.line, true: colors.accent }}
            thumbColor={colors[isEvent ? 'on-accent' : 'ink-muted']}
          />
        </View>
      </Pressable>
    </>
  );
}

const ROW = 'min-h-[56px] flex-row items-center gap-4 py-1.5 active:opacity-60';

type RowProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  value?: string;
  onPress: () => void;
};

function Row({ icon, label, value, onPress }: RowProps) {
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      onPress={onPress}
      className={ROW}
    >
      <View className="w-6 items-center">
        <Ionicons name={icon} size={22} color={colors.accent} accessible={false} />
      </View>
      <Text className="shrink-0">{label}</Text>
      <Text variant="detail" className="flex-1 text-right">
        {value ?? ''}
      </Text>
      <Ionicons name="chevron-forward" size={18} color={colors['ink-muted']} accessible={false} />
    </Pressable>
  );
}
