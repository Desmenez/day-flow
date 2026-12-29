import { useColorScheme } from 'nativewind';

import { usePhoto } from '@/features/photos/use-photo';
import { filledIcon } from '@/features/templates/category-badge';
import type { LabelledCategory } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';

import type { CalendarItem } from './calendar';
import type { ItemDetail } from './use-calendar-items';

/** What every view needs to draw an activity. */
export type ItemContext = {
  categories: ReadonlyMap<string, LabelledCategory>;
  /** From `useCovers`. */
  covers: ReadonlyMap<string, string>;
  describe: (item: CalendarItem, date?: string) => ItemDetail;
};

/**
 * The icon, photo and colours of an activity. Those still to do are filled with their colour.
 * Finished ones have only a little of it, and missed, skipped and overdue ones only an outline.
 */
export function useItemLook(item: CalendarItem, { categories, covers, describe }: ItemContext) {
  const { colorScheme } = useColorScheme();
  const themeColors: Record<string, string> = useThemeColors();
  const isDark = colorScheme === 'dark';
  const color = (name: string) => themeColors[name] ?? '';

  const { activity } = item;
  const category = categories.get(activity.categoryId);
  const fill = color(activity.color ?? category?.color ?? '') || color('category-other');
  const detail = describe(item);
  const isOutline = detail.isHollow === true;
  const isTinted = detail.isFaded === true && !isOutline;
  return {
    detail,
    fill,
    photo: usePhoto(covers.get(activity.id)),
    icon: filledIcon(activity.icon ?? category?.icon),
    isOutline,
    /** Finished, skipped or missed. */
    isFaded: detail.isFaded === true,
    /** In front of the canvas: 26% of the colour, or 16% in light, where more is hard to read on. */
    background: isOutline ? 'transparent' : isTinted ? `${fill}${isDark ? '42' : '29'}` : fill,
    iconColor: isOutline || isTinted ? fill : color('on-category'),
    /** For words in front of `background`. */
    textColor: isOutline
      ? color(detail.isFaded ? 'ink-muted' : 'ink')
      : isTinted
        ? isDark
          ? fill
          : color('ink-muted')
        : color('on-category'),
  };
}
