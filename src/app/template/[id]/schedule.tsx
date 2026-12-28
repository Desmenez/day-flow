import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { scheduleActivity } from '@/features/activities/activity-store';
import { suggestPlan } from '@/features/activities/plan';
import { PlanForm } from '@/features/activities/plan-form';
import { showInCalendar } from '@/features/calendar/calendar-position';
import { DEFAULT_REMINDER } from '@/features/reminders/reminders';
import { templateRepository } from '@/features/templates/template-store';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';
import { dateOf } from '@/utils/wall-time';

export default function ScheduleScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const timeZone = useTimeZone();
  const { id, date, time } = useLocalSearchParams<{ id: string; date?: string; time?: string }>();
  // Read once: what is saved should be what the user saw when opening this.
  const [template] = useState(() => templateRepository.get(id));
  const [suggestion] = useState(() =>
    suggestPlan(template?.durationMinutes ?? null, new Date(), timeZone, { date, time }),
  );

  if (!template) {
    return (
      <View className="flex-1 bg-canvas">
        <EmptyState
          icon="help-circle-outline"
          title={t('template.missing.title')}
          body={t('template.missing.body')}
        />
      </View>
    );
  }
  return (
    <>
      <Stack.Screen options={{ title: t('plan.schedule') }} />
      <PlanForm
        title={template.title}
        initialPlan={suggestion}
        initialReminder={DEFAULT_REMINDER}
        onSave={(plan, reminder) => scheduleActivity(template, plan, reminder)}
        onSaved={(plan) => {
          // Only the calendar gives a date.
          if (!date) return router.back();
          showInCalendar(dateOf(plan.start));
          router.dismissTo('/calendar');
        }}
      />
    </>
  );
}
