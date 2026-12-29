import { Image } from 'expo-image';
import { Pressable, ScrollView, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useI18n } from '@/i18n/use-i18n';

import { USER_AGENT, type Photo } from './services';

const HEIGHT = 170;
const [NARROWEST, WIDEST] = [130, 280];

type PhotosBodyProps = {
  photos: Photo[];
  words: string;
  onError: () => void;
  onOpen: (url: string) => void;
};

/** Photos next to each other. A tap opens the page with the details of one. */
export function PhotosBody({ photos, words, onError, onOpen }: PhotosBodyProps) {
  const { t } = useI18n();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View className="flex-row gap-3 px-4 pt-4">
        {photos.map(({ uri, width, height, credit, page }, index) => {
          const shown = Math.min(WIDEST, Math.max(NARROWEST, (HEIGHT * width) / height));
          return (
            <Pressable
              key={uri}
              accessibilityRole="link"
              accessibilityLabel={t('online.photo', { words, number: index + 1, credit })}
              onPress={() => onOpen(page)}
              className="gap-1 active:opacity-70"
              style={{ width: shown }}
            >
              <View className="overflow-hidden rounded-card bg-line">
                <Image
                  source={{ uri, headers: { 'User-Agent': USER_AGENT } }}
                  contentFit="cover"
                  style={{ width: shown, height: HEIGHT }}
                  // One that is missing leaves a grey place. Without the first, there is a reason.
                  onError={index === 0 ? onError : undefined}
                />
              </View>
              <Text variant="caption" numberOfLines={2}>
                {credit}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}
