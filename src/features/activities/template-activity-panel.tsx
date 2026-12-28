import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { Template } from '@/db/repositories/template-repository';
import { useDatabaseQuery } from '@/db/use-database-query';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';

import { activityRepository, startActivity } from './activity-store';
import { useFinishedLabel } from './use-finished-label';

/** On a template: starts an activity, or continues the one in progress. */
export function TemplateActivityPanel({ template }: { template: Template }) {
  const { t } = useI18n();
  const router = useRouter();
  const themeColors = useThemeColors();
  const finishedLabel = useFinishedLabel();
  const { id: templateId } = template;
  const { current, finished } = useDatabaseQuery(
    useCallback(() => activityRepository.findLatest(templateId), [templateId]),
  );

  const open = (id: string) => router.push({ pathname: '/activity/[id]', params: { id } });
  const start = () =>
    attempt(t, () => {
      // Ignores a second tap that arrives before this screen shows the first one's activity.
      if (activityRepository.findLatest(templateId).current?.id !== current?.id) return;
      open(startActivity(template));
    });

  return (
    <View className="gap-2 pb-6">
      {current ? (
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Button label={t('activity.continue')} icon="play" onPress={() => open(current.id)} />
          </View>
          <View className="flex-1">
            <Button label={t('activity.startAgain')} variant="secondary" onPress={start} />
          </View>
        </View>
      ) : (
        <Button label={t('activity.start')} icon="play" onPress={start} />
      )}
      {finished ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => open(finished.id)}
          className="min-h-touch flex-row items-center gap-2 active:opacity-60"
        >
          <Text variant="label" className="flex-1">
            {finishedLabel(finished)}
          </Text>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={themeColors['ink-muted']}
            accessible={false}
          />
        </Pressable>
      ) : null}
    </View>
  );
}
