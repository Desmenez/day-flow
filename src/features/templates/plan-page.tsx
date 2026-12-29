import { Image } from 'expo-image';
import { useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glow, gradient, stop } from '@/components/ui/gradients';
import { IconButton } from '@/components/ui/icon-button';
import { PlanScrollView } from '@/features/markdown/plan-scroll-view';
import { Cover } from '@/features/photos/cover';
import { usePhoto } from '@/features/photos/use-photo';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

/** The height of the buttons at the top, with the space around them. */
const TOOLS_HEIGHT = 64;
/** A larger banner would push the plan off the screen of a tablet. */
const MAX_BANNER = 420;
/** A little longer than the page takes to slide in. */
const OPENING_MS = 600;

type PlanPageProps = {
  /** The ID of the cover photo. */
  cover: string | undefined;
  /** The buttons at the top, for the look they need there. */
  tools: (variant: 'round' | 'shade') => ReactNode;
  children: ReactNode;
};

/**
 * The page of an activity or a template: its cover up to the edge of the phone, or else a soft
 * light. Its buttons stay in place while the text scrolls. Hide the screen's own header.
 */
export function PlanPage({ cover, tools, children }: PlanPageProps) {
  const { t } = useI18n();
  const router = useRouter();
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { canvas, shade } = useThemeColors();
  const photo = usePhoto(cover);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  const top = insets.top + TOOLS_HEIGHT;
  const banner = photo ? Math.min(width * 0.9, MAX_BANNER) : 0;
  // The title begins where the photo has almost disappeared.
  const start = photo ? Math.max(top, banner * 0.78) : top;
  const isOnPhoto = photo !== undefined && !isScrolled;
  const variant = isOnPhoto ? 'shade' : 'round';

  // Some phones ignore a new colour for the clock and icons while the page slides in.
  useEffect(() => {
    const timer = setTimeout(() => setIsOpen(true), OPENING_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View className="flex-1">
      {isOnPhoto && isOpen && isFocused ? <StatusBar style="light" /> : null}
      {photo ? null : <Glow />}
      <PlanScrollView
        contentContainerClassName="px-gutter"
        contentContainerStyle={{ paddingTop: start, paddingBottom: 40 }}
        scrollEventThrottle={16}
        onScroll={({ nativeEvent }) =>
          // Setting the same value again draws nothing.
          setIsScrolled(nativeEvent.contentOffset.y > Math.max(8, start - top))
        }
      >
        {photo ? (
          <View className="absolute left-0 right-0 top-0" style={{ height: banner }}>
            <Image
              source={photo.uri}
              accessibilityLabel={t('photo.cover')}
              contentFit="cover"
              style={StyleSheet.absoluteFill}
            />
            <View
              pointerEvents="none"
              className="absolute left-0 right-0 top-0"
              style={[
                { height: top },
                gradient(
                  `linear-gradient(to bottom, ${stop(shade, 0.7, 0)}, ${stop(shade, 0, 100)})`,
                ),
              ]}
            />
            <View
              pointerEvents="none"
              className="absolute inset-0"
              style={gradient(
                `linear-gradient(to bottom, ${stop(canvas, 0, 46)}, ${stop(canvas, 0.82, 77)}, ${stop(canvas, 1, 94)})`,
              )}
            />
          </View>
        ) : cover ? (
          // Says why the photo isn't there.
          <View className="pb-3">
            <Cover photo={cover} />
          </View>
        ) : null}
        {children}
      </PlanScrollView>
      <View
        pointerEvents="box-none"
        className={`absolute left-0 right-0 top-0 flex-row items-center gap-2 px-3 ${isScrolled ? 'bg-canvas' : ''}`}
        style={{ height: top, paddingTop: insets.top }}
      >
        {isScrolled ? (
          // The text disappears softly below the buttons.
          <View
            pointerEvents="none"
            className="absolute -bottom-6 left-0 right-0 h-6"
            style={gradient(
              `linear-gradient(to bottom, ${stop(canvas, 1, 0)}, ${stop(canvas, 0, 100)})`,
            )}
          />
        ) : null}
        <IconButton
          icon="arrow-back"
          label={t('common.back')}
          variant={variant}
          onPress={() => router.back()}
        />
        <View pointerEvents="none" className="flex-1" />
        {tools(variant)}
      </View>
    </View>
  );
}
