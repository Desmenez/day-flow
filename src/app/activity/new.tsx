import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { scheduleOwnActivity } from '@/features/activities/activity-store';
import { suggestPlan } from '@/features/activities/plan';
import { returnTo, type ScheduleParams } from '@/features/calendar/schedule-params';
import { PlanEditor } from '@/features/editor/plan-editor';
import { setRequest } from '@/features/planning/planning-store';
import { DEFAULT_REMINDER } from '@/features/reminders/reminders';
import { DEFAULT_CATEGORY_ID } from '@/features/templates/category-choice';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';
import { dateOf, timeOf } from '@/utils/wall-time';

/** Writes and schedules an activity without a template. */
export default function NewActivityScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const timeZone = useTimeZone();
  const { date, time, from = 'today' } = useLocalSearchParams<ScheduleParams>();
  // Kept, so that "changed" means changed by the user and not by the clock.
  const [initial] = useState(() => ({
    plan: suggestPlan(null, new Date(), timeZone, { date, time }),
    reminder: DEFAULT_REMINDER,
    suggestsReminder: true,
    repeat: null,
    // Templates and answers from an AI are mostly routines, so only this screen has it.
    eventByDefault: true,
  }));

  return (
    <PlanEditor
      screenTitle={t('own.new')}
      title=""
      categories={{ categoryId: DEFAULT_CATEGORY_ID }}
      markdown=""
      plan={initial}
      onSave={({ content, choice = initial }) => {
        if (content) scheduleOwnActivity(content, choice);
      }}
      onSaved={({ plan } = initial) => returnTo(router, from, plan)}
      start={{
        onChooseTemplate: () =>
          router.push({ pathname: '/schedule', params: { date, time, from } }),
        onPlanWithAi: (title, choice) => {
          if (title) setRequest(title);
          const { start, end } = choice?.plan ?? {};
          const chosen =
            start && end
              ? {
                  date: dateOf(start),
                  time: timeOf(start),
                  end: timeOf(end),
                  endDate: dateOf(end) === dateOf(start) ? undefined : dateOf(end),
                }
              : { date, time };
          router.push({
            pathname: '/ai',
            params: { ...chosen, from, asksNew: title ? 'yes' : undefined },
          });
        },
      }}
    />
  );
}
