import Ionicons from '@expo/vector-icons/Ionicons';
import type { ListItem } from 'mdast';
import { memo, use, type ReactNode } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';

import { useContentText } from './content-language';
import { TaskPositionsContext, TaskStateContext, type TaskState } from './task-state';

type TaskLook = {
  /** Shown where a picture would be. */
  emoji?: string;
  /** The task's own words, which can be tapped. */
  title: ReactNode;
  /** The amount or the explanation, below the title. */
  detail?: ReactNode;
  /** At the end of the row. */
  value?: ReactNode;
  /** A step of a recipe, for example: its box is below the text. */
  isStep?: boolean;
  /** Whether it is a row of a card, and not nested in other text. */
  isInCard?: boolean;
  /** Anything nested below it. */
  children?: ReactNode;
};

/**
 * Finds the task's state. Every task does this on each tick, so the drawing is kept
 * in TaskRow, which React skips for the tasks that didn't change.
 */
export function TaskItem({ item, ...look }: TaskLook & { item: ListItem }) {
  const state = use(TaskStateContext);
  const position = use(TaskPositionsContext).get(item);
  const saved = position === undefined ? undefined : state?.checked[position];

  return (
    <TaskRow
      checked={saved ?? item.checked === true}
      isTracked={state !== null}
      position={position}
      onToggle={state?.onToggle}
      {...look}
    />
  );
}

type TaskRowProps = TaskLook &
  Pick<TaskState, 'onToggle'> & {
    checked: boolean;
    /** Whether this shows an activity's progress, not just the written text. */
    isTracked: boolean;
    position?: number;
  };

const TaskRow = memo(function TaskRow({
  checked,
  isTracked,
  position,
  onToggle,
  emoji,
  title,
  detail,
  value,
  isStep = false,
  isInCard = false,
  children,
}: TaskRowProps) {
  const t = useContentText();
  const isDone = isTracked && checked;
  const canToggle = onToggle !== undefined && position !== undefined;
  const hasBoxBelow = isStep && emoji !== undefined;
  // The same whether it can be tapped or not, so completing an activity doesn't move the text.
  const spacing = isInCard ? 'min-h-touch py-3' : isTracked ? 'py-[7px]' : '';
  const dimmed = isDone ? 'opacity-60' : '';

  const row = (
    <>
      {hasBoxBelow ? null : (
        <View className={emoji ? 'self-center' : ''}>
          <Checkbox checked={checked} />
        </View>
      )}
      {emoji ? <EmojiTile emoji={emoji} isLarge={isStep} className={dimmed} /> : null}
      <View className={`flex-1 gap-1 ${emoji && !isStep ? 'self-center' : ''}`}>
        <View className={`gap-1 ${dimmed}`}>
          {title}
          {detail}
        </View>
        {hasBoxBelow ? (
          <View className="flex-row items-center gap-2">
            <Checkbox checked={checked} />
            <Text tone={isDone ? 'accent' : 'muted'}>{t('tasks.done')}</Text>
          </View>
        ) : null}
      </View>
      {value ? (
        <View className={`max-w-[40%] ${emoji ? 'self-center' : ''} ${dimmed}`}>{value}</View>
      ) : null}
    </>
  );

  return (
    <View>
      {canToggle ? (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked }}
          // Outside a card a row is 40dp high, and this fills the gaps to reach 48dp.
          hitSlop={isInCard ? undefined : { top: 4, bottom: 4 }}
          onPress={() => onToggle(position)}
          className={`flex-row gap-3 active:opacity-60 ${spacing}`}
        >
          {row}
        </Pressable>
      ) : (
        <View
          accessible
          accessibilityRole="checkbox"
          accessibilityState={{ checked, disabled: true }}
          className={`flex-row gap-3 ${spacing}`}
        >
          {row}
        </View>
      )}
      {children ? (
        <View className={`gap-2 pl-[38px] ${isInCard ? 'pb-3' : 'pt-2'}`}>{children}</View>
      ) : null}
    </View>
  );
});

/** The line height of body text. */
const LINE_HEIGHT = 26;

function Checkbox({ checked }: { checked: boolean }) {
  const themeColors = useThemeColors();
  const { fontScale } = useWindowDimensions();
  return (
    // Centred on the first line, whatever text size the user has chosen.
    <View className="justify-center" style={{ height: LINE_HEIGHT * fontScale }}>
      <Ionicons
        name={checked ? 'checkmark-circle' : 'ellipse-outline'}
        size={26}
        color={checked ? themeColors.accent : themeColors['ink-muted']}
        accessible={false}
      />
    </View>
  );
}

type EmojiTileProps = { emoji: string; isLarge: boolean; className: string };

function EmojiTile({ emoji, isLarge, className }: EmojiTileProps) {
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      className={`items-center justify-center rounded-card bg-canvas ${isLarge ? 'h-20 w-20' : 'h-touch w-touch'} ${className}`}
    >
      {/* A picture, so it keeps its size inside the tile. */}
      <Text variant={isLarge ? 'display' : 'heading'} allowFontScaling={false}>
        {emoji}
      </Text>
    </View>
  );
}
