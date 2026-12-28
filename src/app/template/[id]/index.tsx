import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState, type ComponentProps } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/ui/empty-state';
import { Text } from '@/components/ui/text';
import type { Template } from '@/db/repositories/template-repository';
import { useDatabaseQuery } from '@/db/use-database-query';
import { MarkdownView } from '@/features/markdown/markdown-view';
import { CategoryIcon } from '@/features/templates/category-icon';
import { templateRepository } from '@/features/templates/template-store';
import { useCategories } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';
import { formatDuration } from '@/utils/format-duration';

export default function TemplateScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const template = useDatabaseQuery(useCallback(() => templateRepository.get(id), [id]));
  const [isDeleted, setIsDeleted] = useState(false);

  if (!template) {
    // While leaving after a delete, a "not found" message would only be confusing.
    if (isDeleted) return <View className="flex-1 bg-canvas" />;
    return (
      <View className="flex-1 bg-canvas">
        <EmptyState
          icon="help-circle-outline"
          title={t('template.missing.title')}
          body={t('template.missing.body')}
        />
      </View>
    );
  }

  const duplicate = () =>
    attempt(t, () => {
      const title = t('template.copyTitle', { title: template.title });
      const copyId = templateRepository.duplicate(id, title);
      router.replace({ pathname: '/template/[id]', params: { id: copyId } });
    });

  const confirmDelete = () =>
    Alert.alert(
      t('template.delete.title', { title: template.title }),
      t('template.delete.body'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('template.delete'),
          style: 'destructive',
          onPress: () => {
            if (!attempt(t, () => templateRepository.delete(id))) return;
            setIsDeleted(true);
            router.back();
          },
        },
      ],
      { cancelable: true },
    );

  return (
    <View className="flex-1 bg-canvas">
      <ScrollView contentContainerClassName="px-gutter pb-8">
        <TemplateHeader template={template} />
        {template.markdown.trim() ? (
          <MarkdownView source={template.markdown} title={template.title} />
        ) : (
          <Text tone="muted">{t('template.noContent')}</Text>
        )}
      </ScrollView>
      <ActionBar>
        <Action
          icon="create-outline"
          label={t('template.edit')}
          onPress={() => router.push({ pathname: '/template/[id]/edit', params: { id } })}
        />
        <Action
          icon={template.isFavorite ? 'star' : 'star-outline'}
          label={t('template.favorite')}
          selected={template.isFavorite}
          onPress={() => attempt(t, () => templateRepository.setFavorite(id, !template.isFavorite))}
        />
        <Action icon="copy-outline" label={t('template.duplicate')} onPress={duplicate} />
        <Action icon="trash-outline" label={t('template.delete')} onPress={confirmDelete} />
      </ActionBar>
    </View>
  );
}

function TemplateHeader({ template }: { template: Template }) {
  const { t } = useI18n();
  const category = useCategories().byId.get(template.categoryId);
  const { title, description, durationMinutes, tags } = template;
  const details = [
    category?.label,
    durationMinutes === null ? undefined : formatDuration(durationMinutes, t),
  ].filter(Boolean);

  return (
    <View className="gap-1 pb-6">
      <Text variant="display" accessibilityRole="header">
        {title}
      </Text>
      <View className="flex-row items-center gap-2">
        <CategoryIcon
          icon={template.icon ?? category?.icon}
          color={template.color ?? category?.color}
          size={18}
        />
        <Text variant="label">{details.join(' · ')}</Text>
      </View>
      {tags.length > 0 ? (
        <Text variant="detail">{tags.map((tag) => `#${tag}`).join('  ')}</Text>
      ) : null}
      {description ? <Text className="mt-2">{description}</Text> : null}
    </View>
  );
}

function ActionBar({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className="flex-row border-t border-line bg-surface"
      style={{ paddingBottom: insets.bottom }}
    >
      {children}
    </View>
  );
}

type ActionProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  selected?: boolean;
  onPress: () => void;
};

function Action({ icon, label, selected, onPress }: ActionProps) {
  const themeColors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      className="min-h-touch flex-1 items-center justify-center gap-0.5 py-2 active:opacity-60"
    >
      <Ionicons
        name={icon}
        size={22}
        color={selected ? themeColors.accent : themeColors.ink}
        accessible={false}
      />
      <Text variant="caption">{label}</Text>
    </Pressable>
  );
}
