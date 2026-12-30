import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { usePhoto } from '@/features/photos/use-photo';
import { useThemeColors } from '@/hooks/use-theme-colors';

type TileProps = {
  /** The ID of the user's picture. */
  photo?: string;
  emoji: string;
  size?: 'small' | 'large';
  /** Shows a camera, also when it is empty. */
  isButton?: boolean;
};

/** The picture or emoji of a row. Nothing if it has none and isn't a button. */
export function Tile({ photo: id, emoji, size = 'small', isButton = false }: TileProps) {
  const colors = useThemeColors();
  const photo = usePhoto(id);
  if (!photo && !emoji && !isButton) return null;
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      className={`items-center justify-center overflow-hidden rounded-tile ${
        isButton ? 'border border-line bg-surface' : 'bg-canvas'
      } ${size === 'large' ? 'h-20 w-20' : 'h-10 w-10'}`}
    >
      {photo ? (
        <Image source={photo.uri} contentFit="cover" style={{ width: '100%', height: '100%' }} />
      ) : emoji ? (
        <Text variant={size === 'large' ? 'display' : 'title'} allowFontScaling={false}>
          {emoji}
        </Text>
      ) : (
        <Ionicons name="camera-outline" size={26} color={colors.accent} />
      )}
    </View>
  );
}
