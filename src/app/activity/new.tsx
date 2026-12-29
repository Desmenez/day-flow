import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { scheduleOwnActivity } from '@/features/activities/activity-store';
import { OwnActivityEditor } from '@/features/activities/own-activity-editor';
import { suggestPlan } from '@/features/activities/plan';
import { returnTo, type ScheduleParams } from '@/features/calendar/schedule-params';
import { DEFAULT_REMINDER } from '@/features/reminders/reminders';
import { DEFAULT_CATEGORY_ID } from '@/features/templates/template-draft';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';

const EMPTY_TEXT = { html: '' };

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
    repeat: null,
    // Templates and answers from an AI are mostly routines, so only this screen has it.
    eventByDefault: true,
  }));

  return (
    <OwnActivityEditor
      screenTitle={t('own.new')}
      title=""
      categoryId={DEFAULT_CATEGORY_ID}
      text={EMPTY_TEXT}
      plan={initial}
      onSave={(content, choice = initial) => scheduleOwnActivity(content, choice)}
      onSaved={({ plan } = initial) => returnTo(router, from, plan)}
      onChooseTemplate={() => router.push({ pathname: '/schedule', params: { date, time, from } })}
      onPlanWithAi={() => router.push({ pathname: '/ai', params: { from } })}
    />
  );
}
