import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useI18n } from '@/i18n/use-i18n';

/** Exactly what the AI app is given, all of it. */
export function PromptPreview({ prompt }: { prompt: string }) {
  const { t } = useI18n();
  return (
    <View className="gap-3 rounded-card bg-surface p-4">
      <Text variant="detail">{t('ai.prompt.detail')}</Text>
      <Text variant="caption" selectable>
        {prompt.trimEnd()}
      </Text>
    </View>
  );
}
