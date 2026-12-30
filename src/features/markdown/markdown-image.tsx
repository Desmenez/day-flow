import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { usePhoto } from '@/features/photos/use-photo';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import { isRemoteImage } from './links';
import { photoIdOf } from './photo-text';

const DEFAULT_ASPECT_RATIO = 16 / 9;

type MarkdownImageProps = {
  url: string;
  alt: string;
  /** The user chose its size, so it is as wide as its place, even if that blurs it. */
  fillsWidth?: boolean;
};

export function MarkdownImage({ url, alt, fillsWidth = false }: MarkdownImageProps) {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);
  const [size, setSize] = useState<{ width: number; height: number }>();

  const photo = usePhoto(photoIdOf(url));

  if (!photo && !isRemoteImage(url))
    return <Placeholder alt={alt} reason={t('markdown.image.notImported')} />;
  if (failed) return <Placeholder alt={alt} reason={t('markdown.image.failed')} />;

  return (
    // Fills the width, but never beyond the image's own size, which would blur it.
    <View
      className="overflow-hidden rounded-card bg-line"
      style={{ maxWidth: fillsWidth ? undefined : size?.width }}
    >
      <Image
        source={photo?.uri ?? url}
        accessibilityLabel={alt}
        contentFit="contain"
        style={{
          width: '100%',
          aspectRatio: size ? size.width / size.height : DEFAULT_ASPECT_RATIO,
        }}
        onLoad={({ source }) => {
          const { width, height } = source;
          if (width > 0 && height > 0) setSize({ width, height });
        }}
        onError={() => setFailed(true)}
      />
    </View>
  );
}

function Placeholder({ alt, reason }: { alt: string; reason: string }) {
  const themeColors = useThemeColors();
  return (
    <View className="flex-row items-center gap-3 rounded-card bg-surface p-4">
      <Ionicons
        name="image-outline"
        size={24}
        color={themeColors['ink-muted']}
        accessible={false}
      />
      <View className="flex-1">
        {alt ? <Text>{alt}</Text> : null}
        <Text variant="caption">{reason}</Text>
      </View>
    </View>
  );
}
