import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { readTasks } from '@/features/activities/activity-store';
import { OwnActivityEditor } from '@/features/activities/own-activity-editor';
import { PlanForm } from '@/features/activities/plan-form';
import { toEditorText } from '@/features/markdown/editor-text';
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
  const checked = readTasks(content.markdown).map((task) => task.checked);
  return (
    <OwnActivityEditor
      screenTitle={t('own.edit')}
      title={content.title}
      categoryId={content.categoryId}
      text={toEditorText(content.markdown, checked)}
      plan={choice}
      isDraft
      startsOnPlan={findRowProblem(row, new Date()) !== undefined}
      onSave={(changed, plan = choice) =>
        confirmRow(key, { content: { kind: 'own', ...changed }, choice: plan })
      }
      onSaved={close}
    />
  );
}
