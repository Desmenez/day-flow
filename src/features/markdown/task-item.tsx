import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import type { ListItem } from 'mdast';
import { toString } from 'mdast-util-to-string';
import { memo, use, type ReactNode } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { Pop, useHasChanged } from '@/components/ui/motion';
import { Text } from '@/components/ui/text';
import { usePhoto } from '@/features/photos/use-photo';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import { useContentText } from './content-language';
import { PhotoEditContext, type AskForPhoto } from './photo-edit-context';
import { TaskPositionsContext, TaskStateContext, type TaskState } from './task-state';

type TaskLook = {
  /** The ID of the user's picture. */
  photo?: string;
  /** Shown while there is no picture. */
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
  const askForPhoto = use(PhotoEditContext) ?? undefined;
  const words = item.children[0];
  const saved = position === undefined ? undefined : state?.checked[position];

  return (
    <TaskRow
      checked={saved ?? item.checked === true}
      isTracked={state !== null}
      position={position}
      onToggle={state?.onToggle}
      // Only a task with words of its own has a place for a picture.
      onAskForPhoto={look.isInCard && words?.type === 'paragraph' ? askForPhoto : undefined}
      name={askForPhoto && words ? toString(words).split('\n')[0]?.trim() : undefined}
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
    /** While editing: the tile is a button that asks for a picture. */
    onAskForPhoto?: AskForPhoto;
    /** For screen readers, to tell those buttons apart. */
    name?: string;
  };

const TaskRow = memo(function TaskRow({
  checked,
  isTracked,
  position,
  onToggle,
  onAskForPhoto,
  name,
  photo: photoId,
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
  const photo = usePhoto(photoId);
  const ask =
    onAskForPhoto && position !== undefined
      ? () => onAskForPhoto(position, photoId !== undefined)
      : undefined;
  const hasTile = photo !== undefined || emoji !== undefined || ask !== undefined;
  const hasBoxBelow = isStep && hasTile;
  // The same whether it can be tapped or not, so completing an activity doesn't move the text.
  const spacing = isInCard ? 'min-h-touch py-3' : isTracked ? 'py-[7px]' : '';
  const dimmed = isDone ? 'opacity-60' : '';

  const row = (
    <>
      {hasBoxBelow ? null : (
        <View className={hasTile ? 'self-center' : ''}>
          <Checkbox checked={checked} />
        </View>
      )}
      {hasTile ? (
        <Tile
          uri={photo?.uri}
          emoji={emoji}
          isLarge={isStep}
          className={dimmed}
          name={name}
          onPress={ask}
        />
      ) : null}
      <View className={`flex-1 gap-1 ${hasTile && !isStep ? 'self-center' : ''}`}>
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
        <View className={`max-w-[40%] ${hasTile ? 'self-center' : ''} ${dimmed}`}>{value}</View>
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
          // Otherwise a screen reader couldn't reach the button in it.
          accessible={ask === undefined}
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
  // Boxes that were ticked earlier stay still when the plan opens.
  const hasChanged = useHasChanged(checked);
  return (
    // Centred on the first line, whatever text size the user has chosen.
    <View className="justify-center" style={{ height: LINE_HEIGHT * fontScale }}>
      <Pop isOn={checked && hasChanged}>
        <Ionicons
          name={checked ? 'checkmark-circle' : 'ellipse-outline'}
          size={26}
          color={checked ? themeColors.accent : themeColors['ink-muted']}
          accessible={false}
        />
      </Pop>
    </View>
  );
}

type TileProps = {
  uri?: string;
  emoji?: string;
  isLarge: boolean;
  className: string;
  name?: string;
  onPress?: () => void;
};

/** The user's picture or an emoji. While editing, a button to add or change the picture. */
function Tile({ uri, emoji, isLarge, className, name = '', onPress }: TileProps) {
  const { t } = useI18n();
  const themeColors = useThemeColors();
  const size = isLarge ? 'h-20 w-20' : 'h-touch w-touch';
  const content = uri ? (
    <Image source={uri} contentFit="cover" style={{ width: '100%', height: '100%' }} />
  ) : emoji ? (
    // A picture, so it keeps its size inside the tile.
    <Text variant={isLarge ? 'display' : 'heading'} allowFontScaling={false}>
      {emoji}
    </Text>
  ) : null;

  if (!onPress) {
    return (
      <View
        importantForAccessibility="no-hide-descendants"
        className={`items-center justify-center overflow-hidden rounded-tile bg-canvas ${size} ${className}`}
      >
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t(uri ? 'photo.change' : 'photo.add')}: ${name}`}
      onPress={onPress}
      className={`active:opacity-60 ${size}`}
    >
      <View
        importantForAccessibility="no-hide-descendants"
        className="flex-1 items-center justify-center overflow-hidden rounded-tile bg-canvas"
      >
        {content}
      </View>
      <View
        className={
          content
            ? 'absolute -bottom-1 -right-1 h-6 w-6 items-center justify-center rounded-full border border-line bg-surface'
            : 'absolute inset-0 items-center justify-center'
        }
      >
        <Ionicons
          name="camera-outline"
          size={content ? 14 : 20}
          color={themeColors.accent}
          accessible={false}
        />
      </View>
    </Pressable>
  );
}
