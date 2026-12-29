import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { RoutineDetail } from '@/features/history/routine-detail';

export default function RoutineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <View className="flex-1 bg-canvas">
      <RoutineDetail seriesId={id} />
    </View>
  );
}
