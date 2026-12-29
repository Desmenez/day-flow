import Ionicons from '@expo/vector-icons/Ionicons';
import { use, useCallback, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { OnlinePart } from '@/features/markdown/online-part';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import { CurrencyBody } from './currency-body';
import { getPhotos, getPlace, getRate, getWeather } from './loaders';
import { MapBody, openInMapApp } from './map-body';
import { OnlineContext } from './online-context';
import { PhotosBody } from './photos-body';
import type { OnlineProblem } from './services';
import { useOnline } from './use-online';
import { WeatherBody } from './weather-body';

type IconName = ComponentProps<typeof Ionicons>['name'];

const HOUR = 3_600_000;
const ICONS: Record<OnlinePart['kind'], IconName> = {
  weather: 'partly-sunny-outline',
  map: 'map-outline',
  photos: 'images-outline',
  currency: 'cash-outline',
};
/** Each website has to be named, some of them with a link. */
const SOURCES: Record<OnlinePart['kind'], { name: string; url: string }> = {
  weather: { name: 'Open-Meteo.com (CC BY 4.0)', url: 'https://open-meteo.com/' },
  map: { name: 'OpenStreetMap, Photon', url: 'https://www.openstreetmap.org/copyright' },
  photos: { name: 'Wikimedia Commons', url: 'https://commons.wikimedia.org/' },
  currency: { name: 'Frankfurter', url: 'https://frankfurter.dev/' },
};

const openLink = (url: string) => {
  Linking.openURL(url).catch((error: unknown) => console.warn('Could not open link', error));
};

/** Data from the internet within a plan. Dayflow gets it itself: see `services.ts`. */
export function OnlineCard({ part }: { part: OnlinePart }) {
  const { t } = useI18n();
  const isSaved = use(OnlineContext) !== null;
  const colors = useThemeColors();
  const title =
    part.kind === 'currency'
      ? t('online.currency', { from: part.from, to: part.to })
      : t(`online.${part.kind}`, { words: part.words });
  return (
    <View className="overflow-hidden rounded-card border border-line bg-surface">
      <View className="flex-row items-center gap-3 border-b border-line px-4 py-3">
        <Ionicons name={ICONS[part.kind]} size={20} color={colors.accent} accessible={false} />
        <Text variant="strong" className="flex-1">
          {title}
        </Text>
      </View>
      {isSaved ? (
        <Content part={part} />
      ) : (
        <Notice icon="globe-outline" text={t('online.afterSave')} />
      )}
    </View>
  );
}

function Content({ part }: { part: OnlinePart }) {
  switch (part.kind) {
    case 'weather':
      return <WeatherContent words={part.words} />;
    case 'map':
      return <MapContent words={part.words} />;
    case 'photos':
      return <PhotosContent words={part.words} />;
    case 'currency':
      return <CurrencyContent {...part} />;
  }
}

function WeatherContent({ words }: { words: string }) {
  const { language } = useI18n();
  const date = use(OnlineContext)?.date;
  const load = useCallback(() => getWeather(words, language), [words, language]);
  const { loaded, retry } = useOnline(`weather ${language} ${words}`, load, HOUR);
  return (
    <Body kind="weather" loaded={loaded} onRetry={retry}>
      {loaded?.data ? <WeatherBody weather={loaded.data} date={date} /> : null}
    </Body>
  );
}

function MapContent({ words }: { words: string }) {
  const { t } = useI18n();
  const load = useCallback(() => getPlace(words), [words]);
  const { loaded, retry, failPicture } = useOnline(`map ${words}`, load, Infinity);
  return (
    <Body kind="map" loaded={loaded} onRetry={retry}>
      {loaded?.data ? <MapBody place={loaded.data} onError={failPicture} /> : null}
      {/* The map app can find it even if this one can't. */}
      <View className="px-4 pt-4">
        <Button
          label={t('online.map.open')}
          icon="navigate-outline"
          variant="secondary"
          onPress={() => openInMapApp(words, loaded?.data)}
        />
      </View>
    </Body>
  );
}

function PhotosContent({ words }: { words: string }) {
  const load = useCallback(() => getPhotos(words), [words]);
  const { loaded, retry, failPicture } = useOnline(`photos ${words}`, load, Infinity);
  return (
    <Body kind="photos" loaded={loaded} onRetry={retry}>
      {loaded?.data ? (
        <PhotosBody photos={loaded.data} words={words} onError={failPicture} onOpen={openLink} />
      ) : null}
    </Body>
  );
}

type CurrencyProps = Extract<OnlinePart, { kind: 'currency' }>;

function CurrencyContent({ amount, from, to }: CurrencyProps) {
  const load = useCallback(() => getRate(from, to), [from, to]);
  const { loaded, retry } = useOnline(`currency ${from} ${to}`, load, 6 * HOUR);
  return (
    <Body kind="currency" loaded={loaded} onRetry={retry}>
      {loaded?.data ? <CurrencyBody {...{ amount, from, to }} rate={loaded.data} /> : null}
    </Body>
  );
}

type BodyProps = {
  kind: OnlinePart['kind'];
  loaded: { problem?: OnlineProblem } | undefined;
  onRetry: () => void;
  children: ReactNode;
};

/** The data, or what is wrong and a way to try again. */
function Body({ kind, loaded, onRetry, children }: BodyProps) {
  const { t } = useI18n();
  const colors = useThemeColors();
  const { name, url } = SOURCES[kind];
  const problem = loaded?.problem;
  return (
    <View>
      {!loaded ? (
        <View className="items-center p-6">
          <ActivityIndicator color={colors.accent} accessibilityLabel={t('online.loading')} />
        </View>
      ) : null}
      {problem ? (
        <Notice
          icon={
            problem === 'offline'
              ? 'cloud-offline-outline'
              : problem === 'busy'
                ? 'time-outline'
                : 'search-outline'
          }
          text={t(`online.${problem}`)}
        >
          {problem === 'notFound' ? null : (
            <Button
              label={t('online.again')}
              icon="refresh"
              variant="secondary"
              onPress={onRetry}
            />
          )}
        </Notice>
      ) : null}
      {children}
      <Pressable
        accessibilityRole="link"
        onPress={() => openLink(url)}
        className="min-h-touch justify-center px-4 active:opacity-60"
      >
        <Text variant="caption">{t('online.source', { name })}</Text>
      </Pressable>
    </View>
  );
}

type NoticeProps = { icon: IconName; text: string; children?: ReactNode };

function Notice({ icon, text, children }: NoticeProps) {
  const colors = useThemeColors();
  return (
    <View className="items-center gap-3 px-4 pt-5 pb-4" accessibilityLiveRegion="polite">
      <Ionicons name={icon} size={32} color={colors['ink-muted']} accessible={false} />
      <Text tone="muted" className="text-center">
        {text}
      </Text>
      {children}
    </View>
  );
}
