import { Stack, useLocalSearchParams } from 'expo-router';

import { ReadyPreview } from '@/features/templates/ready/ready-preview';

export default function ReadyTemplateScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ReadyPreview id={id} />
    </>
  );
}
