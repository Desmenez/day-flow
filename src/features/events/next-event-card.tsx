import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { CategoryBadge } from '@/features/templates/category-badge';
import type { LabelledCategory } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import { findNextEvent } from './events';
import { useEvents } from './use-events';

type NextEventCardProps = { categories: ReadonlyMap<string, LabelledCategory> };

/** The first event after today, so that it isn't lost among routines. Opens the list of all. */
export function NextEventCard({ categories }: NextEventCardProps) {
  const { t } = useI18n();
  const router = useRouter();
  const themeColors = useThemeColors();
  const { events, today, timeZone, describe } = useEvents();
  const next = findNextEvent(events, today, timeZone);
  if (!next) return null;
  const category = categories.get(next.categoryId);
  const { when, until } = describe(next);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[t('event.next'), next.title, when, until].join(', ')}
      onPress={() => router.push('/events')}
      className="mx-3.5 mb-2.5 min-h-[72px] flex-row items-center gap-3.5 rounded-card bg-selected px-4 py-3 active:opacity-60"
    >
      <CategoryBadge
        icon={next.icon ?? category?.icon}
        color={next.color ?? category?.color}
        isSmall
      />
      <View className="flex-1">
        <Text variant="caption">{t('event.next')}</Text>
        <Text variant="strong" numberOfLines={2}>
          {next.title}
        </Text>
        <Text variant="detail">{when}</Text>
      </View>
      <Text variant="label" tone="accent" className="max-w-[35%] text-right">
        {until}
      </Text>
      <Ionicons
        name="chevron-forward"
        size={18}
        color={themeColors['ink-muted']}
        accessible={false}
      />
    </Pressable>
  );
}
