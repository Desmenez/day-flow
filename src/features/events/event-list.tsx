import { useRouter } from 'expo-router';
import { FlatList, Pressable, View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { Text } from '@/components/ui/text';
import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { CategoryBadge } from '@/features/templates/category-badge';
import { useCategories, type LabelledCategory } from '@/features/templates/use-categories';
import { useI18n } from '@/i18n/use-i18n';

import { useEvents } from './use-events';

/** Every event that isn't over, the nearest one first. */
export function EventList() {
  const { t } = useI18n();
  const categories = useCategories().byId;
  const { events, describe } = useEvents();
  if (events.length === 0) {
    return (
      <EmptyState icon="star-outline" title={t('event.empty.title')} body={t('event.empty.body')} />
    );
  }
  return (
    <FlatList
      data={events}
      keyExtractor={({ id }) => id}
      renderItem={({ item }) => (
        <EventRow event={item} category={categories.get(item.categoryId)} {...describe(item)} />
      )}
      contentContainerClassName="gap-2 px-3.5 pb-8 pt-2"
    />
  );
}

type EventRowProps = {
  event: ActivitySummary;
  category?: LabelledCategory;
  when: string;
  until: string;
};

function EventRow({ event, category, when, until }: EventRowProps) {
  const router = useRouter();
  const { id, title, icon, color } = event;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, when, until].join(', ')}
      onPress={() => router.push({ pathname: '/activity/[id]', params: { id } })}
      className="min-h-[68px] flex-row items-center gap-3.5 rounded-card bg-surface px-4 py-3 active:opacity-60"
    >
      <CategoryBadge icon={icon ?? category?.icon} color={color ?? category?.color} size="small" />
      <View className="flex-1">
        <Text variant="strong" numberOfLines={2}>
          {title}
        </Text>
        <Text variant="detail">{when}</Text>
      </View>
      <Text variant="label" tone="accent" className="max-w-[35%] text-right">
        {until}
      </Text>
    </Pressable>
  );
}
