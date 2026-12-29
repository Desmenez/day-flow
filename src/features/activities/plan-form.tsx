import { useRef, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { Plan } from '@/db/repositories/activity-repository';
import { askForReminders } from '@/features/reminders/reminder-store';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';

import { firstOf, type PlanChoice, type PlanTarget } from './plan';
import { PlanFields, usePlanProblems } from './plan-fields';

type PlanFormProps = {
  title: string;
  initial: PlanChoice;
  /** The plan is the first time, if it repeats. */
  onSave: (choice: PlanChoice) => void;
  onSaved: (plan: Plan) => void;
  target?: PlanTarget;
  /** The activity being changed. Empty when scheduling a new one. */
  activityId?: string;
  /** The repeat being changed. */
  seriesId?: string;
  /** Saving only hands the plan to another screen, which plans the activity. */
  isDraft?: boolean;
  /** Shown above the time. */
  intro?: ReactNode;
  /** Shown below the time and the reminder. */
  children?: ReactNode;
};

/** Schedules an activity, or changes when it is. */
export function PlanForm({
  title,
  initial,
  onSave,
  onSaved,
  target,
  activityId,
  seriesId,
  isDraft,
  intro,
  children,
}: PlanFormProps) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [choice, setChoice] = useState(initial);
  const { error, isReminderPast } = usePlanProblems(choice);
  const isSaved = useRef(false);

  const save = () => {
    // Ignores a second tap that arrives before this screen closes.
    if (isSaved.current) return;
    const plan = firstOf(choice, new Date());
    isSaved.current = attempt(t, () => onSave({ ...choice, plan }));
    if (!isSaved.current) return;
    onSaved(plan);
    if (!isDraft && choice.reminder !== null && !isReminderPast) void askForReminders();
  };

  return (
    <View className="flex-1 bg-canvas">
      <ScrollView contentContainerClassName="gap-6 px-gutter pb-8">
        <Text variant="heading" accessibilityRole="header">
          {title}
        </Text>
        {intro}
        <PlanFields
          {...choice}
          onChange={setChoice}
          target={target}
          activityId={activityId}
          seriesId={seriesId}
        />
        {children}
      </ScrollView>
      <View
        className="border-t border-line bg-surface px-gutter pt-3"
        style={{ paddingBottom: insets.bottom + 12 }}
      >
        <Button
          label={t('plan.save')}
          icon="checkmark"
          onPress={save}
          disabled={error !== undefined}
        />
      </View>
    </View>
  );
}
