import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';

import { BottomBar } from '@/components/ui/bottom-bar';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { formatDuration } from '@/utils/format-duration';

import { CategoryBadge } from '../category-badge';
import { CategoryIcon } from '../category-icon';
import { useCategories, type LabelledCategory } from '../use-categories';

import type { ReadyState, ReadyTemplate } from './ready-templates';
import { useReady } from './use-ready';

/** All ready-made templates by category. A tap shows one, and its button adds it. */
export function ReadyList() {
  const { t } = useI18n();
  const router = useRouter();
  const { categories } = useCategories();
  const { templates, states, add } = useReady();
  const [chosen, setChosen] = useState<string>();
  const missing = templates.filter(({ id }) => states.get(id)?.is !== 'added');
  const groups = categories
    .map((category) => ({
      category,
      items: templates.filter(({ input }) => input.categoryId === category.id),
    }))
    .filter(({ items }) => items.length > 0);

  const addAll = () => {
    const count = missing.length;
    Alert.alert(
      t('ready.addAll.title', { count }),
      t('ready.addAll.body'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('ready.addAll', { count }), onPress: () => void add(missing) },
      ],
      { cancelable: true },
    );
  };

  return (
    <View className="flex-1 bg-canvas">
      <ScrollView contentContainerClassName="gap-6 pb-10">
        <View className="gap-1 px-gutter">
          <Text variant="display" accessibilityRole="header">
            {t('ready.title')}
          </Text>
          <Text tone="muted">{t('ready.body')}</Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="gap-2 px-gutter py-1"
        >
          <Chip
            label={t('library.filter.all')}
            selected={chosen === undefined}
            onPress={() => setChosen(undefined)}
          />
          {groups.map(({ category }) => (
            <Chip
              key={category.id}
              label={category.label}
              selected={chosen === category.id}
              onPress={() => setChosen(chosen === category.id ? undefined : category.id)}
              icon={<CategoryIcon icon={category.icon} color={category.color} size={16} />}
            />
          ))}
        </ScrollView>
        {groups
          .filter(({ category }) => chosen === undefined || chosen === category.id)
          .map(({ category, items }) => (
            <View key={category.id} className="gap-3 px-gutter">
              <Text variant="title" accessibilityRole="header">
                {category.label}
              </Text>
              {items.map((template) => (
                <ReadyCard
                  key={template.id}
                  template={template}
                  category={category}
                  state={states.get(template.id)}
                  onOpen={() =>
                    router.push({ pathname: '/template/ready/[id]', params: { id: template.id } })
                  }
                  onAdd={() => add([template])}
                />
              ))}
            </View>
          ))}
      </ScrollView>
      <BottomBar>
        {missing.length > 0 ? (
          <Button
            label={t('ready.addAll', { count: missing.length })}
            icon="add"
            variant="secondary"
            onPress={addAll}
          />
        ) : (
          <Text tone="muted" className="py-3 text-center">
            {t('ready.all')}
          </Text>
        )}
      </BottomBar>
    </View>
  );
}

type ReadyCardProps = {
  template: ReadyTemplate;
  category: LabelledCategory;
  state?: ReadyState;
  onOpen: () => void;
  onAdd: () => void;
};

function ReadyCard({ template, category, state, onOpen, onAdd }: ReadyCardProps) {
  const { t } = useI18n();
  const colors = useThemeColors();
  const { title, description, durationMinutes } = template.input;
  const details = [
    template.tool,
    durationMinutes === null ? undefined : formatDuration(durationMinutes, t),
  ];
  const isAdded = state?.is === 'added';
  return (
    <View className="flex-row items-center rounded-card bg-surface">
      <Pressable
        accessibilityRole="button"
        onPress={onOpen}
        className="flex-1 flex-row items-center gap-4 py-4 pl-4 active:opacity-60"
      >
        <CategoryBadge icon={category.icon} color={category.color} size="small" />
        <View className="flex-1 gap-0.5">
          <Text variant="strong">{title}</Text>
          <Text variant="detail">{description}</Text>
          <Text variant="caption" tone="accent">
            <Ionicons name="apps-outline" size={12} color={colors.accent} />{' '}
            {details.filter(Boolean).join(' · ')}
          </Text>
        </View>
      </Pressable>
      {isAdded ? (
        <View
          accessible
          accessibilityLabel={t('ready.added')}
          className="h-touch w-16 items-center justify-center"
        >
          <Ionicons name="checkmark-circle" size={26} color={colors.accent} />
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(state?.is === 'old' ? 'ready.updateOne' : 'ready.addOne', {
            title,
          })}
          onPress={onAdd}
          className="h-touch w-16 items-center justify-center active:opacity-60"
        >
          <View className="h-10 w-10 items-center justify-center rounded-full bg-selected">
            <Ionicons
              name={state?.is === 'old' ? 'refresh' : 'add'}
              size={20}
              color={colors.accent}
            />
          </View>
        </Pressable>
      )}
    </View>
  );
}
