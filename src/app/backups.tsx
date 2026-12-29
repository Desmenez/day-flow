import { Stack } from 'expo-router';
import { View } from 'react-native';

import { BackupList } from '@/features/backup/backup-list';
import { useI18n } from '@/i18n/use-i18n';

export default function BackupsScreen() {
  const { t } = useI18n();
  return (
    <View className="flex-1 bg-canvas">
      <Stack.Screen options={{ title: t('backups.title') }} />
      <BackupList />
    </View>
  );
}
