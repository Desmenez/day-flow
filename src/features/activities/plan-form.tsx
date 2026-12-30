import { useRef, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { BottomBar } from '@/components/ui/bottom-bar';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { Plan } from '@/db/repositories/activity-repository';
import { askForReminders } from '@/features/reminders/reminder-store';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';

import { firstOf, type PlanChoice, type PlanTarget } from './plan';
import { PlanButtons } from './plan-buttons';
import { PlanSheet, type PlanSheetKind } from './plan-sheet';
import { TimeFields, usePlanProblems } from './time-fields';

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
  const [choice, setChoice] = useState(initial);
  const [opened, setOpened] = useState<PlanSheetKind>();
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

  const fields = { choice, onChange: setChoice, target, activityId, seriesId };
  return (
    <View className="flex-1 bg-canvas">
      <ScrollView contentContainerClassName="gap-6 px-gutter pb-8">
        <Text variant="heading" accessibilityRole="header">
          {title}
        </Text>
        {intro}
        <TimeFields {...fields} />
        <PlanButtons {...fields} isReminderPast={isReminderPast} onOpen={setOpened} />
        {children}
      </ScrollView>
      <BottomBar>
        <Button
          label={t('plan.save')}
          icon="checkmark"
          onPress={save}
          disabled={error !== undefined}
        />
      </BottomBar>
      {opened ? <PlanSheet kind={opened} {...fields} onClose={() => setOpened(undefined)} /> : null}
    </View>
  );
}
