import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { ScrollView, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { formatDay } from '@/utils/format-date';

import type { DayWeather, Sky, Weather } from './services';

const SKY_ICONS: Record<Sky, ComponentProps<typeof Ionicons>['name']> = {
  clear: 'sunny-outline',
  partly: 'partly-sunny-outline',
  cloudy: 'cloudy-outline',
  fog: 'reorder-three-outline',
  drizzle: 'rainy-outline',
  rain: 'rainy-outline',
  snow: 'snow-outline',
  storm: 'thunderstorm-outline',
};
const NEXT_DAYS = 6;

const degrees = (value: number) => `${Math.round(value)}°`;

/** The day of the plan if there is a forecast for it, or else today, and the days after it. */
export function WeatherBody({ weather, date }: { weather: Weather; date?: string }) {
  const { t, language } = useI18n();
  const colors = useThemeColors();
  const { place, days } = weather;
  const [today] = days;
  const planned = days.findIndex((day) => day.date === date);
  const first = Math.max(planned, 0);
  const day = days[first] ?? today;
  if (!day || !today) return null;
  const isTooFar = date !== undefined && planned === -1 && date > today.date;
  // Never with the year, because all of these days are near.
  const nameOf = (value: string) => formatDay(value, value, language);
  const describeSky = ({ sky, rain }: DayWeather) =>
    rain === undefined
      ? t(`online.sky.${sky}`)
      : `${t(`online.sky.${sky}`)} · ${t('online.rain', { percent: rain })}`;
  const temperatures = ({ high, low }: DayWeather) => `${degrees(high)} / ${degrees(low)}`;
  return (
    <View className="gap-4 pt-4">
      <View className="gap-3 px-4">
        {isTooFar ? (
          <Text variant="detail">{t('online.weather.tooFar', { date: nameOf(date) })}</Text>
        ) : null}
        <View accessible className="flex-row items-center gap-4">
          <Ionicons name={SKY_ICONS[day.sky]} size={44} color={colors.accent} accessible={false} />
          <View className="flex-1">
            <Text variant="label">
              {day === today ? t('online.today', { date: nameOf(day.date) }) : nameOf(day.date)}
            </Text>
            <Text variant="heading">{temperatures(day)}</Text>
            <Text tone="muted">{describeSky(day)}</Text>
          </View>
        </View>
        <Text variant="caption">{place}</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View className="flex-row gap-5 px-4">
          {days.slice(first + 1, first + 1 + NEXT_DAYS).map((next) => (
            <View
              key={next.date}
              accessible
              accessibilityLabel={`${nameOf(next.date)}, ${temperatures(next)}, ${describeSky(next)}`}
              className="items-center gap-1"
            >
              <Text variant="caption">{nameOf(next.date)}</Text>
              <Ionicons name={SKY_ICONS[next.sky]} size={24} color={colors['ink-muted']} />
              <Text variant="label" tone="ink">
                {temperatures(next)}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
