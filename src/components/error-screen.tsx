import { View } from 'react-native';

import { useI18n } from '@/i18n/use-i18n';

import { Button } from './ui/button';
import { Text } from './ui/text';

type ErrorScreenProps = { kind: 'startup' | 'screen'; onRetry: () => void };

export function ErrorScreen({ kind, onRetry }: ErrorScreenProps) {
  const { t } = useI18n();
  const isStartup = kind === 'startup';

  return (
    <View className="flex-1 justify-center gap-2 bg-canvas px-gutter">
      <Text variant="title" accessibilityRole="header">
        {t(isStartup ? 'startup.error.title' : 'error.screen.title')}
      </Text>
      <Text tone="muted" className="mb-4">
        {t(isStartup ? 'startup.error.body' : 'error.screen.body')}
      </Text>
      <Button label={t('startup.error.retry')} onPress={onRetry} />
    </View>
  );
}
