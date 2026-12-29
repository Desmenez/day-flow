import { useState } from 'react';
import { View } from 'react-native';

import { MoreButton } from '@/components/ui/more-button';
import { Text } from '@/components/ui/text';
import { useI18n } from '@/i18n/use-i18n';

const FEW_LINES = 4;

/** Exactly what will be copied: its first lines, or all of it. */
export function PromptPreview({ prompt }: { prompt: string }) {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <View className="gap-2">
      <Text variant="strong" accessibilityRole="header">
        {t('ai.prompt')}
      </Text>
      <Text variant="detail">{t('ai.prompt.detail')}</Text>
      <View className="rounded-card border border-line bg-surface px-4 pt-1">
        <MoreButton
          label={t(isOpen ? 'common.less' : 'ai.prompt.all')}
          isOpen={isOpen}
          onPress={() => setIsOpen(!isOpen)}
        />
        <Text
          // Android keeps the height of the short text otherwise.
          key={String(isOpen)}
          variant="caption"
          selectable={isOpen}
          numberOfLines={isOpen ? undefined : FEW_LINES}
          className="pb-4"
        >
          {prompt.trimEnd()}
        </Text>
      </View>
    </View>
  );
}
