import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useMemo, useState } from 'react';
import { Linking, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';

import { mapTiles } from './map-tiles';
import { USER_AGENT, type Place } from './services';

const HEIGHT = 220;
const ZOOM = 15;
const PIN = 40;

/** Opens whatever map app the phone has. Without one, the website. */
export function openInMapApp(words: string, place?: Place) {
  const name = encodeURIComponent(place?.name ?? words).replace(/[()]/g, ' ');
  const at = place && `${place.latitude},${place.longitude}`;
  const website = `https://www.openstreetmap.org/${
    place
      ? `?mlat=${place.latitude}&mlon=${place.longitude}#map=${ZOOM}/${place.latitude}/${place.longitude}`
      : `search?query=${encodeURIComponent(words)}`
  }`;
  Linking.openURL(at ? `geo:${at}?q=${at}(${name})` : `geo:0,0?q=${name}`)
    .catch(() => Linking.openURL(website))
    .catch((error: unknown) => console.warn('Could not open a map', error));
}

/** A still map with the place in the middle, and what was found, because that can be wrong. */
export function MapBody({ place, onError }: { place: Place; onError: () => void }) {
  const colors = useThemeColors();
  const [width, setWidth] = useState(0);
  const tiles = useMemo(
    () => (width > 0 ? mapTiles(place, ZOOM, { width, height: HEIGHT }) : []),
    [place, width],
  );
  return (
    <View>
      <View
        className="overflow-hidden bg-line"
        style={{ height: HEIGHT }}
        onLayout={({ nativeEvent }) => setWidth(Math.round(nativeEvent.layout.width))}
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${place.name}, ${place.area}`}
      >
        {tiles.map(({ uri, left, top }) => (
          <Image
            key={uri + left}
            source={{ uri, headers: { 'User-Agent': USER_AGENT } }}
            cachePolicy="disk"
            style={{ position: 'absolute', left, top, width: 256, height: 256 }}
            onError={onError}
          />
        ))}
        <View className="absolute" style={{ left: width / 2 - PIN / 2, top: HEIGHT / 2 - PIN + 3 }}>
          <Ionicons name="location" size={PIN} color={colors.danger} />
        </View>
        <View className="absolute bottom-0 right-0 bg-surface px-2 py-1">
          <Text variant="caption">© OpenStreetMap</Text>
        </View>
      </View>
      <View className="px-4 pt-3">
        <Text variant="strong">{place.name}</Text>
        {place.area ? <Text variant="detail">{place.area}</Text> : null}
      </View>
    </View>
  );
}
