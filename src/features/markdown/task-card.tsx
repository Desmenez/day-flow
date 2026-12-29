import Ionicons from '@expo/vector-icons/Ionicons';
import type { List, Paragraph, PhrasingContent } from 'mdast';
import { use, type ReactNode } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import { useContentText } from './content-language';
import { Inline, type Definitions } from './inline';
import { hasOwnNumber, readTaskParts, taskListKind, type TaskListKind } from './plan-parts';
import { TaskItem } from './task-item';
import { TaskPositionsContext, TaskStateContext } from './task-state';

type TaskCardProps = {
  list: List;
  definitions: Definitions;
  /** The heading right above, which can say that these are steps. */
  heading?: string;
  /** Draws what is nested in a task. */
  renderBlock: (node: List['children'][number]['children'][number], key: number) => ReactNode;
};

/** A list of checkboxes on a card, with how many are done. */
export function TaskCard({ list, definitions, heading, renderBlock }: TaskCardProps) {
  const t = useContentText();
  const kind = taskListKind(list, heading);
  return (
    <View className="rounded-card border border-line bg-surface px-4">
      {kind === 'items' ? <ItemCount list={list} /> : null}
      {list.children.map((item, index) => {
        const [first, ...others] = item.children;
        const hasLine = first?.type === 'paragraph';
        const nested = hasLine ? others : item.children;
        const stepLabel = t('tasks.step', { number: index + 1 });
        const look = hasLine ? lineLook(first, kind, definitions, stepLabel) : { title: null };
        return (
          <View key={index} className={index > 0 ? 'border-t border-line' : ''}>
            <TaskItem item={item} isInCard isStep={kind === 'steps'} {...look}>
              {nested.length > 0 ? nested.map(renderBlock) : null}
            </TaskItem>
          </View>
        );
      })}
      {kind === 'steps' ? <StepProgress list={list} /> : null}
    </View>
  );
}

/** How the task's own text is drawn. */
export function lineLook(
  line: Paragraph,
  kind: TaskListKind,
  definitions: Definitions,
  stepLabel = '',
) {
  const { photo, emoji, title, amount, value, detail } = readTaskParts(line, kind);
  const inline = (nodes: PhrasingContent[]) => <Inline nodes={nodes} definitions={definitions} />;
  const isStep = kind === 'steps';
  return {
    photo,
    emoji,
    title: (
      <Text variant={isStep ? 'strong' : 'body'}>
        {isStep && !hasOwnNumber(title) ? `${stepLabel} — ` : null}
        {inline(title)}
      </Text>
    ),
    detail: amount ? (
      <Text variant="detail">{inline(amount)}</Text>
    ) : detail.length > 0 ? (
      <Text tone={isStep ? 'ink' : 'muted'}>{inline(detail)}</Text>
    ) : undefined,
    value: value ? (
      <Text tone="muted" className="text-right">
        {inline(value)}
      </Text>
    ) : undefined,
  };
}

/** Where these tasks are in the document, and how many are done. Only in an activity. */
function useProgress(list: List) {
  const state = use(TaskStateContext);
  const positionOf = use(TaskPositionsContext);
  if (!state) return undefined;
  const positions = list.children.flatMap((item) => positionOf.get(item) ?? []);
  const done = positions.filter((position) => state.checked[position]);
  return { done, total: positions.length, onClear: state.onClear };
}

function ItemCount({ list }: { list: List }) {
  const t = useContentText();
  const progress = useProgress(list);
  if (!progress) return null;
  const { done, total } = progress;
  return (
    <View className="flex-row justify-between gap-3 border-b border-line py-3">
      <Text tone="muted" className="flex-1">
        {t('tasks.prepare')}
      </Text>
      <Text tone="muted">{t('tasks.count', { checked: done.length, total })}</Text>
    </View>
  );
}

function StepProgress({ list }: { list: List }) {
  const t = useContentText();
  const { t: appText } = useI18n();
  const themeColors = useThemeColors();
  const progress = useProgress(list);
  if (!progress || progress.total === 0) return null;
  const { done, total, onClear } = progress;
  const percent = Math.round((done.length / total) * 100);

  const clear = () =>
    Alert.alert(
      appText('tasks.clear.title'),
      appText('tasks.clear.body', { count: done.length }),
      [
        { text: appText('common.cancel'), style: 'cancel' },
        {
          text: appText('tasks.clear.confirm'),
          style: 'destructive',
          onPress: () => onClear?.(done),
        },
      ],
      { cancelable: true },
    );

  return (
    <View className="gap-3 border-t border-line py-4">
      <View className="flex-row justify-between gap-3">
        <Text tone="muted" className="flex-1">
          {t('tasks.progress')}
        </Text>
        <Text variant="strong">{`${percent}%`}</Text>
      </View>
      <View className="h-1 overflow-hidden rounded-full bg-line">
        <View className="h-1 bg-accent" style={{ width: `${percent}%` }} />
      </View>
      {onClear ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: done.length === 0 }}
          disabled={done.length === 0}
          onPress={clear}
          className={`min-h-touch flex-row items-center justify-center gap-2 rounded-full border border-line px-4 active:opacity-60 ${done.length === 0 ? 'opacity-40' : ''}`}
        >
          <Ionicons name="refresh" size={18} color={themeColors['ink-muted']} accessible={false} />
          <Text tone="muted">{t('tasks.clear')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
