import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import { usePictureState } from './picture-store';
import { usePhoto } from './use-photo';

/** A tall picture would push the plan off the screen, so its middle is shown. */
const TALLEST = 4 / 3;
const WIDEST = 2;

/** The large picture above a plan. Nothing if it has none. */
export function Cover({ photo: id }: { photo: string | undefined }) {
  const { t } = useI18n();
  const photo = usePhoto(id);
  const state = usePictureState(id);
  if (!id) return null;
  if (!photo) {
    return (
      <View className="rounded-card border border-line bg-surface p-4">
        <Text variant="caption">{t(state ? `photo.${state}` : 'markdown.image.notImported')}</Text>
      </View>
    );
  }
  const shape = Math.min(WIDEST, Math.max(TALLEST, photo.width / photo.height));
  return (
    <View className="overflow-hidden rounded-card bg-line">
      <Image
        source={photo.uri}
        accessibilityLabel={t('photo.cover')}
        contentFit="cover"
        style={{ width: '100%', aspectRatio: shape }}
      />
    </View>
  );
}

type CoverFieldProps = { photo: string | undefined; onPress: () => void };

/** The cover while editing: tap to add or change it. */
export function CoverField({ photo, onPress }: CoverFieldProps) {
  const { t } = useI18n();
  const colors = useThemeColors();
  const label = t(photo ? 'photo.cover.change' : 'photo.cover.add');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="active:opacity-60"
    >
      <Cover photo={photo} />
      <View
        className={
          photo
            ? 'absolute bottom-3 right-3 min-h-touch flex-row items-center gap-2 rounded-full border border-line bg-surface px-4'
            : 'min-h-touch flex-row items-center justify-center gap-2 rounded-card border border-dashed border-line px-4 py-6'
        }
      >
        <Ionicons name="camera-outline" size={20} color={colors.accent} accessible={false} />
        <Text variant="label" tone="accent">
          {label}
        </Text>
      </View>
    </Pressable>
  );
}
