import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';

import { useDatabaseQuery } from '@/db/use-database-query';
import { HistoryList } from '@/features/history/history-list';
import { templateRepository } from '@/features/templates/template-store';

/** Every time something from one template was completed or skipped. */
export default function TemplateHistoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const template = useDatabaseQuery(useCallback(() => templateRepository.get(id), [id]));
  return (
    <View className="flex-1 bg-canvas">
      <Stack.Screen options={{ title: template?.title ?? '' }} />
      <HistoryList templateId={id} />
    </View>
  );
}
