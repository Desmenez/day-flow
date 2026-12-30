import { Image } from 'expo-image';
import { View } from 'react-native';

import { usePhoto } from '@/features/photos/use-photo';
import { CategoryBadge } from '@/features/templates/category-badge';
import type { LabelledCategory } from '@/features/templates/use-categories';

import type { LibraryItem } from './library';

type LibraryBadgeProps = { item: LibraryItem; category?: LabelledCategory; cover?: string };

/** The cover of a plan or template in a circle, or the icon of its category. */
export function LibraryBadge({ item, category, cover }: LibraryBadgeProps) {
  const photo = usePhoto(cover);
  const { icon, color } = item.kind === 'plan' ? item.activity : item.template;
  if (!photo) {
    return <CategoryBadge icon={icon ?? category?.icon} color={color ?? category?.color} />;
  }
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      className="h-[52px] w-[52px] overflow-hidden rounded-full bg-line"
    >
      <Image source={photo.uri} contentFit="cover" style={{ width: 52, height: 52 }} />
    </View>
  );
}
