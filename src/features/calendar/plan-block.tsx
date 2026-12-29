import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { formatDuration } from '@/utils/format-duration';
import { minutesBetween, timeOf } from '@/utils/wall-time';

import type { CalendarItem } from './calendar';
import { PhotoFill } from './photo-fill';
import { useItemLook, type ItemContext } from './use-item-look';

/** From these heights, at the normal text size, there is room for a second line and for more. */
const TWO_LINES = 54;
const TALL = 110;

type PlanBlockProps = ItemContext & {
  item: CalendarItem;
  /** Shares the width with another activity. */
  isNarrow: boolean;
  /** For example "From Thu 31 Dec, 21:00", if it began the day before. */
  from?: string;
  /** For example "Until Fri 1 Jan, 01:30", if it goes on after midnight. */
  until?: string;
  style: { top: number; height: number; left: number; width: number };
  onPress: () => void;
};

/** An activity on the timeline of a day, as tall as it is long. */
export function PlanBlock({
  item,
  isNarrow,
  from,
  until,
  style,
  onPress,
  ...context
}: PlanBlockProps) {
  const { t } = useI18n();
  const { fontScale } = useWindowDimensions();
  const themeColors = useThemeColors();
  const look = useItemLook(item, context);
  const { detail, fill, photo, icon, isOutline, isFaded, background, iconColor } = look;
  const { title } = item.activity;

  const height = style.height / Math.max(1, fontScale);
  const hasTwoLines = height >= TWO_LINES;
  const isTall = height >= TALL;
  const photoBehind = hasTwoLines ? photo : undefined;
  const words = photoBehind ? themeColors['on-shade'] : look.textColor;
  const isAlarming = detail.tone === 'danger' && isOutline && !photoBehind;
  const detailColor = isAlarming ? themeColors.danger : words;

  const edges = [from, until].filter((edge) => edge !== undefined);
  const length = formatDuration(Math.max(0, minutesBetween(item.start, item.end)), t);
  const details = isTall
    ? `${detail.text} · ${length}`
    : edges.length > 0
      ? edges.join(' · ')
      : isNarrow
        ? // That it overlaps is clear from the one beside it.
          [detail.state, `${timeOf(item.start)}–${timeOf(item.end)}`].filter(Boolean).join(' · ')
        : detail.text;
  const short = edges[0] ?? [detail.state, timeOf(item.start)].filter(Boolean).join(' · ');
  const corners = `${from ? '' : 'rounded-t-[18px]'} ${until ? '' : 'rounded-b-[18px]'}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, detail.text, ...edges].join(', ')}
      onPress={onPress}
      style={style}
      className={`absolute overflow-hidden bg-canvas active:opacity-70 ${corners}`}
    >
      {photoBehind ? (
        <PhotoFill uri={photoBehind.uri} shade={isTall ? 'top' : 'left'} isFaded={isFaded} />
      ) : null}
      <View
        pointerEvents="none"
        className={`absolute inset-0 ${corners}`}
        style={
          photoBehind || isOutline
            ? {
                borderColor: fill,
                borderWidth: 2,
                borderTopWidth: from ? 0 : 2,
                borderBottomWidth: until ? 0 : 2,
              }
            : { backgroundColor: background }
        }
      />
      {isTall && from ? (
        <Edge icon="arrow-up" text={from} color={words} isOnPhoto={photoBehind !== undefined} />
      ) : null}
      <View
        className={`flex-1 flex-row ${isNarrow ? 'gap-2 px-2.5' : 'gap-3 px-4'} ${isTall ? 'pt-3' : 'items-center'}`}
      >
        {photoBehind && !isNarrow ? (
          <View
            className="h-10 w-10 items-center justify-center rounded-full"
            style={{ backgroundColor: fill }}
          >
            <Ionicons name={icon} size={20} color={themeColors['on-category']} />
          </View>
        ) : photo && !photoBehind ? (
          <View className="h-8 w-8 overflow-hidden rounded-[10px]">
            <Image source={photo.uri} contentFit="cover" style={{ width: 32, height: 32 }} />
          </View>
        ) : (
          <Ionicons
            name={icon}
            size={hasTwoLines ? 22 : 18}
            color={photoBehind ? words : iconColor}
          />
        )}
        <View className="flex-1">
          <Text
            variant={isNarrow ? 'label' : 'strong'}
            numberOfLines={isTall ? 2 : 1}
            style={{ color: words }}
          >
            {title}
          </Text>
          {hasTwoLines ? (
            <Text variant="caption" numberOfLines={isTall ? 2 : 1} style={{ color: detailColor }}>
              {details}
            </Text>
          ) : null}
        </View>
        {hasTwoLines || isNarrow ? null : (
          <Text
            variant="caption"
            numberOfLines={1}
            className="max-w-[55%]"
            style={{ color: detailColor }}
          >
            {short}
          </Text>
        )}
        {detail.icon && !isNarrow ? (
          <Ionicons
            name={detail.icon}
            size={isFaded && !isOutline ? 22 : 16}
            color={photoBehind ? words : isFaded && !isOutline ? iconColor : words}
          />
        ) : null}
      </View>
      {isTall && until ? (
        <Edge icon="arrow-down" text={until} color={words} isOnPhoto={photoBehind !== undefined} />
      ) : null}
    </Pressable>
  );
}

type EdgeProps = {
  icon: 'arrow-up' | 'arrow-down';
  text: string;
  color?: string;
  isOnPhoto: boolean;
};

/** Where an activity goes on in another day. */
function Edge({ icon, text, color, isOnPhoto }: EdgeProps) {
  return (
    <View
      className={`min-h-9 flex-row items-center justify-center gap-2 px-3 ${isOnPhoto ? 'bg-shade/75' : 'bg-scrim/15'}`}
    >
      <Ionicons name={icon} size={16} color={color} />
      <Text variant="label" numberOfLines={1} className="shrink" style={{ color }}>
        {text}
      </Text>
    </View>
  );
}
