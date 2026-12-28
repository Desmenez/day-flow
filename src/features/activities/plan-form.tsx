import { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { Plan } from '@/db/repositories/activity-repository';
import { askForReminders } from '@/features/reminders/reminder-store';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';

import { PlanFields, usePlanProblems } from './plan-fields';

type PlanFormProps = {
  title: string;
  initialPlan: Plan;
  initialReminder: number | null;
  onSave: (plan: Plan, reminderMinutes: number | null) => void;
  onSaved: (plan: Plan) => void;
  /** The activity being changed. Empty when scheduling a new one. */
  activityId?: string;
};

/** Schedules an activity, or changes when it is. */
export function PlanForm({
  title,
  initialPlan,
  initialReminder,
  onSave,
  onSaved,
  activityId,
}: PlanFormProps) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [choice, setChoice] = useState({ plan: initialPlan, reminder: initialReminder });
  const { error, isReminderPast } = usePlanProblems(choice);
  const isSaved = useRef(false);

  const save = () => {
    // Ignores a second tap that arrives before this screen closes.
    if (isSaved.current) return;
    const { plan, reminder } = choice;
    isSaved.current = attempt(t, () => onSave(plan, reminder));
    if (!isSaved.current) return;
    onSaved(plan);
    if (reminder !== null && !isReminderPast) void askForReminders();
  };

  return (
    <View className="flex-1 bg-canvas">
      <ScrollView contentContainerClassName="gap-6 px-gutter pb-8">
        <Text variant="heading" accessibilityRole="header">
          {title}
        </Text>
        <PlanFields {...choice} onChange={setChoice} activityId={activityId} />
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
