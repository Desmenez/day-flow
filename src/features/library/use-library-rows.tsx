import { useRouter } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';

import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { useCovers, useTemplateCovers } from '@/features/photos/use-covers';
import { useCategories } from '@/features/templates/use-categories';

import { ItemMenu } from './item-menu';
import type { LibraryGroup, LibraryItem } from './library';
import { LibraryRow } from './library-row';
import { useDescribeItem } from './use-describe-item';

/** Draws the lines of the Library, and the menu of the one whose dots were tapped. */
export function useLibraryRows(plans: readonly ActivitySummary[], group?: LibraryGroup) {
  const router = useRouter();
  const describe = useDescribeItem(group);
  const categories = useCategories().byId;
  const planCovers = useCovers(plans.map(({ id }) => id));
  const templateCovers = useTemplateCovers();
  /** `visit` changes with every tap, also on the same dots. */
  const [opened, setOpened] = useState<{ item: LibraryItem; visit: number }>();

  const openItem = useCallback(
    ({ kind, id }: LibraryItem) =>
      router.push({
        pathname: kind === 'plan' ? '/activity/[id]' : '/template/[id]',
        params: { id },
      }),
    [router],
  );
  const openMenu = useCallback(
    (item: LibraryItem) => setOpened((before) => ({ item, visit: (before?.visit ?? 0) + 1 })),
    [],
  );

  const propsOf = (item: LibraryItem) => {
    const { categoryId } = item.kind === 'plan' ? item.activity : item.template;
    return {
      item,
      category: categories.get(categoryId),
      cover: (item.kind === 'plan' ? planCovers : templateCovers).get(item.id),
    };
  };
  const renderRow = (item: LibraryItem): ReactNode => (
    <LibraryRow {...propsOf(item)} detail={describe(item)} onOpen={openItem} onMenu={openMenu} />
  );
  const menu = opened ? (
    <ItemMenu key={opened.visit} {...propsOf(opened.item)} detail={describe(opened.item).text} />
  ) : null;
  return { renderRow, menu };
}
