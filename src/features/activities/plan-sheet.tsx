import { useState } from 'react';

import { Sheet } from '@/components/ui/sheet';
import { ReminderPicker } from '@/features/reminders/reminder-picker';
import { useI18n } from '@/i18n/use-i18n';

import type { PlanChoice, PlanTarget } from './plan';
import { findPlanProblems } from './plan-problems';
import { RepeatFields } from './repeat-fields';
import { TimeFields, usePlanProblems } from './time-fields';

export type PlanSheetKind = 'time' | 'repeat' | 'reminder';

/** The window that has what is wrong with a choice. */
export const sheetWithProblem = (choice: PlanChoice | undefined): PlanSheetKind =>
  choice && findPlanProblems(choice, new Date()).error === 'noDates' ? 'repeat' : 'time';

type PlanSheetProps = {
  kind: PlanSheetKind;
  choice: PlanChoice;
  /** Once, when the window closes, and only if something was changed. */
  onChange: (choice: PlanChoice) => void;
  target?: PlanTarget;
  activityId?: string;
  seriesId?: string;
  onClose: () => void;
};

const TITLES = {
  time: 'own.mode.time',
  repeat: 'repeat.title',
  reminder: 'reminder.title',
} as const;

/** A small window for one thing about a plan. */
export function PlanSheet({
  kind,
  choice: initial,
  onChange,
  target,
  activityId,
  seriesId,
  onClose,
}: PlanSheetProps) {
  const { t } = useI18n();
  // Kept here while it's open. Drawing the whole page again for each minute would be slow.
  const [choice, setChoice] = useState(initial);
  const { isReminderPast } = usePlanProblems(choice);
  const close = () => {
    if (choice !== initial) onChange(choice);
    onClose();
  };
  return (
    <Sheet title={t(TITLES[kind])} onClose={close}>
      {kind === 'time' ? (
        <TimeFields
          choice={choice}
          onChange={setChoice}
          target={target}
          activityId={activityId}
          seriesId={seriesId}
        />
      ) : null}
      {kind === 'repeat' ? (
        <RepeatFields choice={choice} onChange={setChoice} isExisting={target === 'repeat'} />
      ) : null}
      {kind === 'reminder' ? (
        <ReminderPicker
          value={choice.reminder}
          onChange={(reminder) => setChoice({ ...choice, reminder })}
          isAlarm={choice.isAlarm === true}
          onChangeAlarm={(isAlarm) => setChoice({ ...choice, isAlarm })}
          isPast={isReminderPast}
        />
      ) : null}
    </Sheet>
  );
}
