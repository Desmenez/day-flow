import { Stack } from 'expo-router';
import { View } from 'react-native';

import { EventList } from '@/features/events/event-list';
import { useI18n } from '@/i18n/use-i18n';

export default function EventsScreen() {
  const { t } = useI18n();
  return (
    <View className="flex-1 bg-canvas">
      <Stack.Screen options={{ title: t('event.coming') }} />
      <EventList />
    </View>
  );
}
