import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useCallback, useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { useDatabaseQuery } from '@/db/use-database-query';
import { activityRepository } from '@/features/activities/activity-store';
import { toTemplate } from '@/features/activities/reuse';
import { useActivityActions } from '@/features/activities/use-activity-actions';
import { templateRepository } from '@/features/templates/template-store';
import { useTemplateActions } from '@/features/templates/use-template-actions';
import type { LabelledCategory } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';

import type { LibraryItem } from './library';
import { LibraryBadge } from './library-badge';

type ItemMenuProps = {
  item: LibraryItem;
  detail: string;
  category?: LabelledCategory;
  cover?: string;
};

/**
 * What can be done with a plan or a template. Give it a new `key` to open it again: it stays on
 * screen, without its window, for the questions that follow.
 */
export function ItemMenu(props: ItemMenuProps) {
  return props.item.kind === 'plan' ? <PlanMenu {...props} /> : <TemplateMenu {...props} />;
}

function PlanMenu(props: ItemMenuProps) {
  const { t } = useI18n();
  const router = useRouter();
  const { id } = props.item;
  const activity = useDatabaseQuery(useCallback(() => activityRepository.get(id), [id]));
  const actions = useActivityActions(activity, { from: 'library' });
  const saveAsTemplate = () =>
    attempt(t, () => {
      const [templateId] = activity ? templateRepository.create([toTemplate(activity)]) : [];
      if (templateId) router.push({ pathname: '/template/[id]', params: { id: templateId } });
    });
  if (!activity) return null;
  return (
    <Menu
      {...props}
      dialog={actions.dialog}
      tiles={[
        ...(actions.isEditable
          ? [{ icon: 'create-outline', label: t('template.edit'), onPress: actions.edit } as const]
          : []),
        // One that was started has no time to change any more.
        ...(activity.status === 'planned'
          ? [
              {
                icon: 'time-outline',
                label: t('own.mode.time'),
                onPress: actions.changeTime,
              } as const,
            ]
          : []),
        {
          icon: 'copy-outline',
          label: t('library.copy'),
          onPress: () => router.push({ pathname: '/activity/[id]/copy', params: { id } }),
        },
        {
          icon: 'trash-outline',
          label: t('template.delete'),
          onPress: actions.remove,
          isDestructive: true,
        },
      ]}
      rows={[
        { icon: 'bookmark-outline', label: t('library.saveAsTemplate'), onPress: saveAsTemplate },
        { icon: 'share-social-outline', label: t('library.share'), onPress: actions.share },
      ]}
    />
  );
}

function TemplateMenu(props: ItemMenuProps) {
  const { t } = useI18n();
  const { id } = props.item;
  const template = useDatabaseQuery(useCallback(() => templateRepository.get(id), [id]));
  const actions = useTemplateActions(template);
  if (!template) return null;
  return (
    <Menu
      {...props}
      dialog={actions.dialog}
      tiles={[
        { icon: 'create-outline', label: t('template.edit'), onPress: actions.edit },
        { icon: 'calendar-outline', label: t('plan.schedule'), onPress: actions.schedule },
        { icon: 'copy-outline', label: t('library.copy'), onPress: () => actions.duplicate() },
        {
          icon: 'trash-outline',
          label: t('template.delete'),
          onPress: actions.remove,
          isDestructive: true,
        },
      ]}
      rows={[
        {
          icon: template.isFavorite ? 'star' : 'star-outline',
          label: t(template.isFavorite ? 'library.unfavorite' : 'library.favorite'),
          onPress: actions.toggleFavorite,
        },
        { icon: 'share-social-outline', label: t('library.share'), onPress: actions.share },
      ]}
    />
  );
}

type MenuAction = {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  isDestructive?: boolean;
};

type MenuProps = ItemMenuProps & { tiles: MenuAction[]; rows: MenuAction[]; dialog: ReactNode };

function Menu({ item, detail, category, cover, tiles, rows, dialog }: MenuProps) {
  const { t } = useI18n();
  const colors = useThemeColors();
  const [isOpen, setIsOpen] = useState(true);
  const { title } = item.kind === 'plan' ? item.activity : item.template;
  if (!isOpen) return dialog;

  // Another window or screen follows, so this one makes room for it.
  const run = (action: MenuAction) => () => {
    setIsOpen(false);
    action.onPress();
  };
  return (
    <Sheet
      title={title}
      heading={
        <View className="flex-row items-center gap-4">
          <LibraryBadge item={item} category={category} cover={cover} />
          <View className="flex-1">
            <Text variant="title" accessibilityRole="header" numberOfLines={2}>
              {title}
            </Text>
            {detail ? <Text variant="detail">{detail}</Text> : null}
          </View>
        </View>
      }
      doneLabel={t('common.cancel')}
      isDoneQuiet
      onClose={() => setIsOpen(false)}
    >
      <View className="flex-row gap-2">
        {tiles.map((action) => (
          <Pressable
            key={action.label}
            accessibilityRole="button"
            onPress={run(action)}
            className="min-h-[76px] flex-1 items-center justify-center gap-1 rounded-card bg-surface px-1 py-3 active:opacity-60"
          >
            <Ionicons
              name={action.icon}
              size={24}
              color={colors[action.isDestructive ? 'danger' : 'ink']}
              accessible={false}
            />
            <Text
              variant="label"
              tone={action.isDestructive ? 'danger' : 'ink'}
              className="self-stretch text-center"
            >
              {action.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <View>
        {rows.map((action) => (
          <Pressable
            key={action.label}
            accessibilityRole="button"
            onPress={run(action)}
            className="min-h-[56px] flex-row items-center gap-4 py-1.5 active:opacity-60"
          >
            <View className="w-6 items-center">
              <Ionicons name={action.icon} size={22} color={colors.accent} accessible={false} />
            </View>
            <Text className="flex-1">{action.label}</Text>
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}
