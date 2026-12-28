import { Alert, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { Activity } from '@/db/repositories/activity-repository';
import { templateRepository } from '@/features/templates/template-store';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';

import { activityRepository, previewUpdate } from './activity-store';

/** Offers the new version when the template has changed since the activity started. */
export function UpdateNotice({ activity }: { activity: Activity }) {
  const { t } = useI18n();
  const { id, status, templateId, templateRevision, latestRevision } = activity;

  if (status !== 'in_progress' || !templateId) return null;
  if (latestRevision === null || latestRevision === templateRevision) return null;

  const confirmUpdate = () =>
    attempt(t, () => {
      const template = templateRepository.get(templateId);
      if (!template) return;
      const { items, lostTicks } = previewUpdate(activity, template);
      Alert.alert(
        t('activity.update.title'),
        lostTicks > 0
          ? t('activity.update.losesTicks', { count: lostTicks })
          : t('activity.update.keepsTicks'),
        [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('activity.update.confirm'),
            onPress: () =>
              attempt(t, () => activityRepository.updateFromTemplate(id, template, items)),
          },
        ],
        { cancelable: true },
      );
    });

  return (
    <View className="mb-6 gap-3 rounded-card border border-line bg-surface p-4">
      <Text variant="strong">{t('activity.update.available')}</Text>
      <Button label={t('activity.update')} variant="secondary" onPress={confirmUpdate} />
    </View>
  );
}
