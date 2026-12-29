import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { gradient, stop } from '@/components/ui/gradients';
import { useThemeColors } from '@/hooks/use-theme-colors';

type PhotoFillProps = {
  uri: string;
  /** Where the words are, so where the photo has to be darkest. */
  shade: 'left' | 'top' | 'all';
  /** For what is finished. */
  isFaded?: boolean;
};

/** A photo behind the words of an activity. Its parent hides what is outside. */
export function PhotoFill({ uri, shade, isFaded = false }: PhotoFillProps) {
  const { shade: dark } = useThemeColors();
  const background = {
    left: `linear-gradient(to right, ${stop(dark, 0.88, 0)}, ${stop(dark, 0.7, 55)}, ${stop(dark, 0.3, 100)})`,
    top: `linear-gradient(to bottom, ${stop(dark, 0.85, 0)}, ${stop(dark, 0.65, 35)}, ${stop(dark, 0.1, 70)})`,
    all: `linear-gradient(to bottom, ${stop(dark, 0.6, 0)}, ${stop(dark, 0.5, 100)})`,
  }[shade];
  return (
    <View pointerEvents="none" className="absolute inset-0 bg-shade">
      <Image
        source={uri}
        contentFit="cover"
        style={[StyleSheet.absoluteFill, { opacity: isFaded ? 0.45 : 1 }]}
      />
      <View className="absolute inset-0" style={gradient(background)} />
    </View>
  );
}
