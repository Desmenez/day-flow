import { View } from 'react-native';

import { Text } from '@/components/ui/text';

import { CategoryBadge } from './category-badge';
import { categoriesOf, type CategoryChoice } from './category-choice';
import { useCategories } from './use-categories';

/** More would leave too little room for the title. */
const MOST = 3;

/** Small badges for the categories besides the main one. Most activities have none. */
export function OtherCategories({ choice }: { choice: CategoryChoice }) {
  const [, ...others] = categoriesOf(choice);
  return others.length > 0 ? <Badges ids={others} /> : null;
}

function Badges({ ids }: { ids: string[] }) {
  const { byId } = useCategories();
  const shown = ids.length > MOST ? ids.slice(0, MOST - 1) : ids;
  return (
    <View importantForAccessibility="no-hide-descendants" className="flex-row items-center gap-1.5">
      {shown.map((id) => (
        <CategoryBadge key={id} icon={byId.get(id)?.icon} color={byId.get(id)?.color} size="tiny" />
      ))}
      {ids.length > shown.length ? (
        <Text variant="label">{`+${ids.length - shown.length}`}</Text>
      ) : null}
    </View>
  );
}
