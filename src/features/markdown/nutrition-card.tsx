import { View } from 'react-native';

import { Text } from '@/components/ui/text';

import { useContentText } from './content-language';
import type { Macro, Nutrition } from './plan-parts';

const COLORS: Record<Macro, string> = {
  protein: 'bg-protein',
  carbs: 'bg-carbs',
  fat: 'bg-fat',
};

/** The energy, and how much of it is protein, carbs and fat. */
export function NutritionCard({ energy, macros, caption, others }: Nutrition) {
  const t = useContentText();
  const hasShares = macros.every(({ share }) => share !== undefined);
  return (
    <View className="gap-4 rounded-card border border-line bg-surface p-4">
      <View accessible>
        <Text variant="detail">{[t('nutrition.energy'), caption].filter(Boolean).join(' · ')}</Text>
        <Text variant="display">{energy.amount}</Text>
        {energy.unit ? <Text tone="muted">{energy.unit}</Text> : null}
      </View>
      {hasShares ? (
        <View className="h-1.5 flex-row overflow-hidden rounded-full bg-line">
          {macros.map(({ name, share }) => (
            <View key={name} className={COLORS[name]} style={{ flex: share }} />
          ))}
        </View>
      ) : null}
      <View className="flex-row flex-wrap gap-x-4 gap-y-3">
        {macros.map(({ name, amount }) => (
          <View key={name} accessible className="min-w-[80px] flex-1">
            <View className="flex-row items-center gap-2">
              <View className={`h-2 w-2 rounded-full ${COLORS[name]}`} />
              <Text variant="label">{t(`nutrition.${name}`)}</Text>
            </View>
            <Text variant="title">{amount}</Text>
          </View>
        ))}
      </View>
      {others.length > 0 ? (
        <View className="gap-1 border-t border-line pt-3">
          {others.map(({ name, amount }, index) => (
            <View key={index} accessible className="flex-row justify-between gap-3">
              <Text variant="detail" className="flex-1">
                {name}
              </Text>
              <Text variant="detail">{amount}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
