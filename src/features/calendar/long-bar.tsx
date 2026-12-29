import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';

import { dayOfLong, type CalendarItem } from './calendar';
import { PhotoFill } from './photo-fill';
import { useItemLook, type ItemContext } from './use-item-look';

/** More days than this are only in the text. */
const MAX_PARTS = 7;

type LongBarProps = ItemContext & { item: CalendarItem; date: string };

/** An activity of several days, such as a trip, above the other activities of one of its days. */
export function LongBar({ item, date, ...context }: LongBarProps) {
  const router = useRouter();
  const themeColors = useThemeColors();
  const look = useItemLook(item, context);
  const { fill, photo, icon, isOutline, isFaded, background } = look;
  const { id, title } = item.activity;
  const { text, tone } = context.describe(item, date);
  const { day, days } = dayOfLong(item, date);
  const words = photo ? themeColors['on-shade'] : look.textColor;
  const isAlarming = tone === 'danger' && isOutline && !photo;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${text}`}
      onPress={() => router.push({ pathname: '/activity/[id]', params: { id } })}
      className="mx-3.5 mb-2 min-h-[60px] flex-row items-center gap-3.5 overflow-hidden rounded-[20px] bg-canvas px-4 py-1.5 active:opacity-70"
    >
      {photo ? <PhotoFill uri={photo.uri} shade="left" isFaded={isFaded} /> : null}
      <View
        pointerEvents="none"
        className="absolute inset-0 rounded-[20px]"
        style={
          photo || isOutline
            ? { borderColor: fill, borderWidth: 2 }
            : { backgroundColor: background }
        }
      />
      {photo ? (
        <View
          className="h-10 w-10 items-center justify-center rounded-full"
          style={{ backgroundColor: fill }}
        >
          <Ionicons name={icon} size={20} color={themeColors['on-category']} />
        </View>
      ) : (
        <Ionicons name={icon} size={24} color={look.iconColor} />
      )}
      <View className="flex-1">
        <Text variant="strong" numberOfLines={1} style={{ color: words }}>
          {title}
        </Text>
        <Text
          variant="caption"
          numberOfLines={2}
          style={{ color: isAlarming ? themeColors.danger : words }}
        >
          {text}
        </Text>
      </View>
      {days <= MAX_PARTS ? (
        <View className="flex-row gap-1">
          {Array.from({ length: days }, (_, index) => (
            <View
              key={index}
              className="h-1.5 rounded-full"
              style={{
                width: days > 4 ? 10 : 18,
                backgroundColor: words,
                opacity: index < day ? 1 : 0.3,
              }}
            />
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}
