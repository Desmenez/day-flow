import Ionicons from '@expo/vector-icons/Ionicons';
import type { ListItem } from 'mdast';
import { memo, use, type ReactNode } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { useThemeColors } from '@/hooks/use-theme-colors';

import { TaskPositionsContext, TaskStateContext, type TaskState } from './task-state';

type TaskItemProps = {
  item: ListItem;
  /** The task's own line, which can be tapped. */
  line: ReactNode;
  /** Anything nested below it. */
  children?: ReactNode;
};

/**
 * Finds the task's state. Every task does this on each tick, so the drawing is kept
 * in TaskRow, which React skips for the tasks that didn't change.
 */
export function TaskItem({ item, line, children }: TaskItemProps) {
  const state = use(TaskStateContext);
  const position = use(TaskPositionsContext).get(item);
  const saved = position === undefined ? undefined : state?.checked[position];

  return (
    <TaskRow
      checked={saved ?? item.checked === true}
      isTracked={state !== null}
      position={position}
      onToggle={state?.onToggle}
      line={line}
    >
      {children}
    </TaskRow>
  );
}

type TaskRowProps = Omit<TaskItemProps, 'item'> &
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
  line,
  children,
}: TaskRowProps) {
  const isDone = isTracked && checked;
  const text = <View className={`flex-1 gap-2 ${isDone ? 'opacity-60' : ''}`}>{line}</View>;

  return (
    <View className="gap-2">
      {onToggle && position !== undefined ? (
        // 40dp high, with hitSlop filling the gaps between items to reach 48dp.
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked }}
          hitSlop={{ top: 4, bottom: 4 }}
          onPress={() => onToggle(position)}
          className="flex-row gap-3 py-[7px] active:opacity-60"
        >
          <Checkbox checked={checked} />
          {text}
        </Pressable>
      ) : (
        // Same padding as above, so completing an activity doesn't move the text.
        <View className={`flex-row gap-3 ${isTracked ? 'py-[7px]' : ''}`}>
          <View
            accessible
            accessibilityRole="checkbox"
            accessibilityState={{ checked, disabled: true }}
          >
            <Checkbox checked={checked} />
          </View>
          {text}
        </View>
      )}
      {children ? <View className="gap-2 pl-[34px]">{children}</View> : null}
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
        name={checked ? 'checkbox' : 'square-outline'}
        size={22}
        color={checked ? themeColors.accent : themeColors['ink-muted']}
        accessible={false}
      />
    </View>
  );
}
