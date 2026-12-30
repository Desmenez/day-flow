import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState, type ComponentProps } from 'react';
import { Pressable, View } from 'react-native';

import { BottomBar } from '@/components/ui/bottom-bar';
import { EmptyState } from '@/components/ui/empty-state';
import { IconButton } from '@/components/ui/icon-button';
import { Text } from '@/components/ui/text';
import { useDatabaseQuery } from '@/db/use-database-query';
import { TemplateActivityPanel } from '@/features/activities/template-activity-panel';
import { MarkdownView } from '@/features/markdown/markdown-view';
import { splitCover } from '@/features/markdown/photo-text';
import { OnlineContext } from '@/features/online/online-context';
import { ContentHeader } from '@/features/templates/content-header';
import { PlanPage } from '@/features/templates/plan-page';
import { templateRepository } from '@/features/templates/template-store';
import { useTemplateActions } from '@/features/templates/use-template-actions';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

/** The weather is for today, because a template has no date. */
const NO_DATE = {};

export default function TemplateScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const template = useDatabaseQuery(useCallback(() => templateRepository.get(id), [id]));
  const { cover, text } = useMemo(() => splitCover(template?.markdown ?? ''), [template?.markdown]);
  const [isDeleted, setIsDeleted] = useState(false);
  const actions = useTemplateActions(template, {
    onDeleted: () => {
      setIsDeleted(true);
      router.back();
    },
  });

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

  const openCopy = (copyId: string) =>
    router.replace({ pathname: '/template/[id]', params: { id: copyId } });

  return (
    <View className="flex-1 bg-canvas">
      <Stack.Screen options={{ headerShown: false }} />
      <PlanPage
        cover={cover}
        tools={(variant) => (
          <IconButton
            icon="share-social-outline"
            label={t('export.title')}
            variant={variant}
            onPress={actions.share}
          />
        )}
      >
        <ContentHeader content={template} tags={template.tags} />
        <TemplateActivityPanel template={template} />
        {text.trim() ? (
          <OnlineContext value={NO_DATE}>
            <MarkdownView source={text} title={template.title} />
          </OnlineContext>
        ) : cover ? null : (
          <Text tone="muted">{t('template.noContent')}</Text>
        )}
      </PlanPage>
      <ActionBar>
        <Action icon="create-outline" label={t('template.edit')} onPress={actions.edit} />
        <Action
          icon={template.isFavorite ? 'star' : 'star-outline'}
          label={t('template.favorite')}
          selected={template.isFavorite}
          onPress={actions.toggleFavorite}
        />
        <Action
          icon="copy-outline"
          label={t('template.duplicate')}
          onPress={() => actions.duplicate(openCopy)}
        />
        <Action icon="trash-outline" label={t('template.delete')} onPress={actions.remove} />
      </ActionBar>
      {actions.dialog}
    </View>
  );
}

function ActionBar({ children }: { children: React.ReactNode }) {
  return (
    <BottomBar>
      <View className="flex-row overflow-hidden rounded-card bg-surface">{children}</View>
    </BottomBar>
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
