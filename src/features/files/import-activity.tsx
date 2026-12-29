import { Stack, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { scheduleOwnActivity } from '@/features/activities/activity-store';
import { PlanForm } from '@/features/activities/plan-form';
import { MarkdownView } from '@/features/markdown/markdown-view';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';

import { ImportGone } from './import-gone';
import { ImportNotes } from './import-notes';
import { getPendingActivity } from './pending-import';
import { planFromFile } from './plan-from-file';

/** Shows an activity from a file, and plans it once the user has checked its time. */
export function ImportActivity() {
  const { t } = useI18n();
  const router = useRouter();
  const timeZone = useTimeZone();
  // Read once: another file could arrive while this is open.
  const [imported] = useState(getPendingActivity);
  const [suggested] = useState(() => imported && planFromFile(imported, new Date(), timeZone));
  const savedId = useRef<string>(undefined);

  if (!imported || !suggested) return <ImportGone />;
  const { notes, content } = imported;
  const title = content.title || t('own.new');
  return (
    <>
      <Stack.Screen options={{ title: t('import.activity.title') }} />
      <PlanForm
        title={title}
        initial={suggested.choice}
        onSave={(choice) => {
          savedId.current = scheduleOwnActivity({ ...content, title }, choice);
        }}
        onSaved={() => {
          if (!savedId.current) return;
          router.replace({ pathname: '/activity/[id]', params: { id: savedId.current } });
        }}
        intro={<ImportNotes notes={notes} hasPassed={suggested.hasPassed} />}
      >
        {content.markdown.trim() ? (
          <View className="border-t border-line pt-6">
            <Text variant="label" className="mb-2">
              {t('own.text')}
            </Text>
            <MarkdownView source={content.markdown} title={title} />
          </View>
        ) : null}
      </PlanForm>
    </>
  );
}
