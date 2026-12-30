import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { Pressable, View } from 'react-native';

import { IconButton } from '@/components/ui/icon-button';
import { Text } from '@/components/ui/text';
import { OtherCategories } from '@/features/templates/other-categories';
import type { LabelledCategory } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import type { LibraryItem } from './library';
import { LibraryBadge } from './library-badge';
import type { ItemDetail } from './use-describe-item';

type LibraryRowProps = {
  item: LibraryItem;
  detail: ItemDetail;
  category?: LabelledCategory;
  cover?: string;
  /** Keep these the same between renders. */
  onOpen: (item: LibraryItem) => void;
  onMenu: (item: LibraryItem) => void;
};

/** A plan or a template, with a button for what can be done with it. */
export const LibraryRow = memo(
  function LibraryRow({ item, detail, category, cover, onOpen, onMenu }: LibraryRowProps) {
    const { t } = useI18n();
    const colors = useThemeColors();
    const content = item.kind === 'plan' ? item.activity : item.template;
    const { title } = content;
    const isFavorite = item.kind === 'template' && item.template.isFavorite;
    const { text, icon, isOverdue = false } = detail;
    return (
      <View className="flex-row items-center pr-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[title, text, isFavorite && t('template.favorite')]
            .filter(Boolean)
            .join(', ')}
          onPress={() => onOpen(item)}
          onLongPress={() => onMenu(item)}
          className="flex-1 flex-row items-center gap-4 py-2 pl-gutter active:opacity-60"
        >
          <LibraryBadge item={item} category={category} cover={cover} />
          <View className="flex-1">
            <Text variant="strong" numberOfLines={2}>
              {title}
            </Text>
            {text ? (
              <View className="flex-row gap-1.5">
                {icon ? (
                  <Ionicons
                    name={icon}
                    size={15}
                    color={colors['ink-muted']}
                    accessible={false}
                    style={{ marginTop: 3 }}
                  />
                ) : null}
                <Text
                  variant="detail"
                  tone={isOverdue ? 'danger' : 'muted'}
                  numberOfLines={2}
                  className="shrink"
                >
                  {text}
                </Text>
              </View>
            ) : null}
          </View>
          <OtherCategories choice={content} />
          {isFavorite ? (
            <Ionicons name="star" size={18} color={colors.accent} accessible={false} />
          ) : null}
        </Pressable>
        <IconButton
          icon="ellipsis-vertical"
          label={t('library.menu', { title })}
          onPress={() => onMenu(item)}
        />
      </View>
    );
  },
  // The words are made anew for each drawing, and are the same most of the time.
  (before, after) =>
    before.item === after.item &&
    before.category === after.category &&
    before.cover === after.cover &&
    before.onOpen === after.onOpen &&
    before.onMenu === after.onMenu &&
    before.detail.text === after.detail.text &&
    before.detail.icon === after.detail.icon &&
    before.detail.isOverdue === after.detail.isOverdue,
);
