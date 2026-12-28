import { View } from 'react-native';

import { useI18n } from '@/i18n/use-i18n';

import { Button } from './ui/button';
import { Text } from './ui/text';

export function StartupError({ onRetry }: { onRetry: () => void }) {
  const { t } = useI18n();

  return (
    <View className="flex-1 justify-center gap-2 bg-canvas px-gutter">
      <Text variant="title" accessibilityRole="header">
        {t('startup.error.title')}
      </Text>
      <Text className="mb-4 text-ink-muted">{t('startup.error.body')}</Text>
      <Button label={t('startup.error.retry')} onPress={onRetry} />
    </View>
  );
}
