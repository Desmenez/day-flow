import { Alert, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { Activity } from '@/db/repositories/activity-repository';
import { templateRepository } from '@/features/templates/template-store';
import { useI18n, type Translate } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';

import { activityRepository, previewUpdate, repeats } from './activity-store';
import { findBegun, isMissed } from './repeats';

/**
 * The first date to update when an activity follows a repeat: this one or the next, whichever is
 * first. One that was missed is updated by itself, because the dates after it have begun.
 */
function updateFrom(activity: Activity): { seriesId: string; from: string } | undefined {
  const { seriesId, occurrenceDate, hasRow } = activity;
  const now = new Date();
  const summary = { ...activity, totalItems: 0, checkedItems: 0 };
  if (hasRow || !seriesId || !occurrenceDate) return undefined;
  if (isMissed(summary, findBegun(activityRepository.listParts(), now), now)) return undefined;
  const next = repeats.findNext(seriesId, now)?.occurrenceDate ?? occurrenceDate;
  return { seriesId, from: next < occurrenceDate ? next : occurrenceDate };
}

function describeRepeatUpdate(
  t: Translate,
  { seriesId, from }: { seriesId: string; from: string },
) {
  const count = activityRepository.countChanged(seriesId, from);
  const separate = count > 0 ? `\n\n${t('repeat.change.separate', { count })}` : '';
  return `${t('activity.update.repeat')}${separate}`;
}

/** Offers the new version when the template has changed since the activity was planned or started. */
export function UpdateNotice({ activity }: { activity: Activity }) {
  const { t } = useI18n();
  const { id, status, templateId, templateRevision, latestRevision } = activity;

  const isPlanned = status === 'planned';
  if ((!isPlanned && status !== 'in_progress') || !templateId) return null;
  if (latestRevision === null || latestRevision === templateRevision) return null;

  const confirmUpdate = () =>
    attempt(t, () => {
      const template = templateRepository.get(templateId);
      if (!template) return;
      const { items, lostTicks } = previewUpdate(activity, template);
      const repeat = updateFrom(activity);
      Alert.alert(
        t('activity.update.title'),
        repeat
          ? describeRepeatUpdate(t, repeat)
          : isPlanned
            ? t('activity.update.keepsTime')
            : lostTicks > 0
              ? t('activity.update.losesTicks', { count: lostTicks })
              : t('activity.update.keepsTicks'),
        [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('activity.update.confirm'),
            onPress: () =>
              attempt(t, () =>
                repeat
                  ? activityRepository.updateSeriesFromTemplate(
                      repeat.seriesId,
                      repeat.from,
                      template,
                    )
                  : activityRepository.updateFromTemplate(id, template, items),
              ),
          },
        ],
        { cancelable: true },
      );
    });

  return (
    <View className="mb-6 gap-3 rounded-card border border-line bg-surface p-4">
      <Text variant="strong">
        {t(isPlanned ? 'activity.update.availablePlanned' : 'activity.update.available')}
      </Text>
      <Button label={t('activity.update')} variant="secondary" onPress={confirmUpdate} />
    </View>
  );
}
