import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { PlanForm } from '@/features/activities/plan-form';
import { PlanEditor } from '@/features/editor/plan-editor';
import { useI18n } from '@/i18n/use-i18n';

import { CheckAnswer } from './check-answer';
import { confirmRow, getAnswer } from './planning-store';
import { findRowProblem } from './schedule-rows';

/** Changes one activity of an answer. It is saved later, together with the others. */
export function EditRow() {
  const { t } = useI18n();
  const router = useRouter();
  const { key } = useLocalSearchParams<{ key: string }>();
  // Read once: the editor keeps its own copy until the user is done.
  const [row] = useState(() => getAnswer()?.rows.find((candidate) => candidate.key === key));

  // Says that the answer is gone.
  if (!row) return <CheckAnswer />;
  const { content, choice } = row;
  const close = () => router.back();
  if (content.kind === 'template') {
    return (
      <>
        <Stack.Screen options={{ title: t('own.edit') }} />
        <PlanForm
          title={content.title}
          initial={choice}
          isDraft
          onSave={(changed) => confirmRow(key, { content, choice: changed })}
          onSaved={close}
        />
      </>
    );
  }
  return (
    <PlanEditor
      screenTitle={t('own.edit')}
      title={content.title}
      categoryId={content.categoryId}
      markdown={content.markdown}
      plan={choice}
      isDraft
      startsOnPlan={findRowProblem(row, new Date()) !== undefined}
      onSave={({ content: changed, choice: plan = choice }) =>
        confirmRow(key, { content: { ...content, ...changed }, choice: plan })
      }
      onSaved={close}
    />
  );
}
