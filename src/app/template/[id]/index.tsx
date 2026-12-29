import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState, type ComponentProps } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/ui/empty-state';
import { IconButton } from '@/components/ui/icon-button';
import { Text } from '@/components/ui/text';
import { useDatabaseQuery } from '@/db/use-database-query';
import { TemplateActivityPanel } from '@/features/activities/template-activity-panel';
import { templateFile } from '@/features/files/create-files';
import { ExportDialog } from '@/features/files/export-dialog';
import { MarkdownView } from '@/features/markdown/markdown-view';
import { PlanScrollView } from '@/features/markdown/plan-scroll-view';
import { splitCover } from '@/features/markdown/photo-text';
import { OnlineContext } from '@/features/online/online-context';
import { Cover } from '@/features/photos/cover';
import { ContentHeader } from '@/features/templates/content-header';
import { templateRepository } from '@/features/templates/template-store';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';

/** The weather is for today, because a template has no date. */
const NO_DATE = {};

export default function TemplateScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const template = useDatabaseQuery(useCallback(() => templateRepository.get(id), [id]));
  const { cover, text } = useMemo(() => splitCover(template?.markdown ?? ''), [template?.markdown]);
  const [isDeleted, setIsDeleted] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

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
      <Stack.Screen
        options={{
          headerRight: () => (
            <IconButton
              icon="share-social-outline"
              label={t('export.title')}
              onPress={() => setIsExporting(true)}
            />
          ),
        }}
      />
      <PlanScrollView contentContainerClassName="px-gutter pb-8">
        <ContentHeader
          content={template}
          tags={template.tags}
          cover={cover ? <Cover photo={cover} /> : undefined}
        />
        <TemplateActivityPanel template={template} />
        {text.trim() ? (
          <OnlineContext value={NO_DATE}>
            <MarkdownView source={text} title={template.title} />
          </OnlineContext>
        ) : cover ? null : (
          <Text tone="muted">{t('template.noContent')}</Text>
        )}
      </PlanScrollView>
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
      {isExporting ? (
        <ExportDialog
          request={{
            body: t('export.template.body', { title: template.title }),
            markdown: template.markdown,
            createFile: () => templateFile(template),
          }}
          onClose={() => setIsExporting(false)}
        />
      ) : null}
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
