import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import type { ColorName } from '@/theme/colors';

import type { LibraryGroup } from './library';

type Tile = Exclude<LibraryGroup, 'done' | 'all'>;

const TILES: { group: Tile; icon: ComponentProps<typeof Ionicons>['name']; color: ColorName }[] = [
  { group: 'scheduled', icon: 'calendar', color: 'category-work' },
  { group: 'events', icon: 'star', color: 'category-meals' },
  { group: 'repeats', icon: 'repeat', color: 'accent' },
  { group: 'templates', icon: 'bookmark', color: 'category-personal' },
];

type LibraryTilesProps = {
  counts: Record<Tile | 'done', number>;
  onOpen: (group: LibraryGroup) => void;
};

/** The groups of the Library as large buttons, with how much is in each. */
export function LibraryTiles({ counts, onOpen }: LibraryTilesProps) {
  const { t } = useI18n();
  const colors = useThemeColors();
  return (
    <View className="gap-3 px-gutter">
      <View className="flex-row flex-wrap justify-between gap-y-3">
        {TILES.map(({ group, icon, color }) => (
          <Pressable
            key={group}
            accessibilityRole="button"
            accessibilityLabel={`${t(`library.${group}`)}, ${counts[group]}`}
            onPress={() => onOpen(group)}
            className="min-h-[104px] w-[48.5%] justify-between gap-2 rounded-card bg-surface p-4 active:opacity-60"
          >
            <View className="flex-row items-center justify-between">
              <Ionicons name={icon} size={24} color={colors[color]} accessible={false} />
              <Text variant="heading">{counts[group]}</Text>
            </View>
            <Text variant="strong">{t(`library.${group}`)}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('library.done')}, ${counts.done}`}
        onPress={() => onOpen('done')}
        className="min-h-[56px] flex-row items-center gap-4 rounded-card bg-surface px-4 active:opacity-60"
      >
        <Ionicons name="checkmark-circle" size={24} color={colors.accent} accessible={false} />
        <Text variant="strong" className="flex-1">
          {t('library.done')}
        </Text>
        <Text tone="muted">{counts.done}</Text>
        <Ionicons name="chevron-forward" size={18} color={colors['ink-muted']} accessible={false} />
      </Pressable>
    </View>
  );
}
