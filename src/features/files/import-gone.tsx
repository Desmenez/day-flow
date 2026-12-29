import { Stack } from 'expo-router';
import { View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { useI18n } from '@/i18n/use-i18n';

/** Shown if Android closed the app while the user was checking an import. */
export function ImportGone() {
  const { t } = useI18n();
  return (
    <View className="flex-1 bg-canvas">
      <Stack.Screen options={{ title: t('import.title') }} />
      <EmptyState
        icon="document-outline"
        title={t('import.gone.title')}
        body={t('import.gone.body')}
      />
    </View>
  );
}
