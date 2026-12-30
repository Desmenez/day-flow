import Ionicons from '@expo/vector-icons/Ionicons';
import { memo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Text } from '@/components/ui/text';
import {
  changeBlock,
  type AppBlock,
  type Block,
  type HeadingBlock,
  type PhotoBlock,
  type TableBlock,
  type TasksBlock,
  type TextBlock,
} from '@/features/markdown/blocks/block';
import { readPlain, toOneParagraph } from '@/features/markdown/blocks/inline-text';
import { writeBlock } from '@/features/markdown/blocks/write-blocks';
import { MarkdownImage } from '@/features/markdown/markdown-image';
import { MarkdownView } from '@/features/markdown/markdown-view';
import { FULL_WIDTH, MAX_WIDTH_BESIDE, MIN_WIDTH, snapWidth } from '@/features/markdown/photo-look';
import { photoIdOf } from '@/features/markdown/photo-text';
import { usePhoto } from '@/features/photos/use-photo';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import { describeBlock } from './describe-block';
import { changeCell, changePhotoLook, moveItem } from './editor-state';
import { AddRowButton } from './sheets';
import { Grip } from './sorter';
import { PlainField, RichField, type ActiveText } from './text-fields';
import { Tile } from './tile';

/** What the parts of a plan can do. The same for all of them, so that one change draws one part. */
export type BlockActions = {
  /** With a topic, several changes in a row are one step to undo. */
  change: (change: (blocks: Block[]) => Block[], topic?: string) => void;
  /** For a part whose field has the cursor, or gets it now. */
  select: (id: string) => void;
  /** Selects a part without a field: nothing is typed in any more. */
  pick: (id: string) => void;
  /** Opens the fields of a block. */
  open: (id: string) => void;
  openRow: (id: string, rowId: string) => void;
  addRow: (id: string) => void;
  activate: (active: ActiveText | undefined) => void;
};

type ViewProps<T> = { block: T; isSelected: boolean; actions: BlockActions };

const replace = <T extends Block>(actions: BlockActions, changed: T, topic?: string) =>
  actions.change(
    (blocks) => blocks.map((block) => (block.id === changed.id ? changed : block)),
    topic,
  );

/** One part of a plan, as on its page, but ready to be changed. */
export const BlockView = memo(function BlockView({ block, isSelected, actions }: ViewProps<Block>) {
  const props = { isSelected, actions };
  switch (block.kind) {
    case 'text':
      return <TextView block={block} {...props} />;
    case 'heading':
      return <HeadingView block={block} {...props} />;
    case 'tasks':
      return <TasksView block={block} {...props} />;
    case 'table':
      return block.isNutrition ? (
        <Shown block={block} onPress={() => actions.open(block.id)} />
      ) : (
        <TableView block={block} {...props} />
      );
    case 'photo':
      return <PhotoView block={block} {...props} />;
    case 'app':
      return <AppView block={block} onPress={() => actions.open(block.id)} />;
    case 'facts':
    case 'online':
      return <Shown block={block} onPress={() => actions.open(block.id)} />;
    case 'line':
    case 'kept':
      return <Shown block={block} onPress={() => actions.pick(block.id)} />;
  }
});

/** Drawn like on the page. A tap does the only thing there is to do. */
function Shown({
  block,
  onPress,
  children,
}: {
  block: Block;
  onPress: () => void;
  children?: ReactNode;
}) {
  const { t } = useI18n();
  const { name, words } = describeBlock(block);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[t(name), words].filter(Boolean).join(': ')}
      onPress={onPress}
      className="min-h-touch justify-center active:opacity-60"
    >
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
        {children ?? <MarkdownView source={writeBlock(block)} />}
      </View>
    </Pressable>
  );
}

/** Its code only runs on the page of a saved plan, so here it is a card with its name. */
function AppView({ block, onPress }: { block: AppBlock; onPress: () => void }) {
  const { t } = useI18n();
  const colors = useThemeColors();
  return (
    <Shown block={block} onPress={onPress}>
      <View className="flex-row items-center gap-3 rounded-card bg-surface px-4 py-4">
        <Ionicons name="apps-outline" size={22} color={colors.accent} />
        <View className="flex-1">
          <Text variant="strong">{block.title || t('miniApp.untitled')}</Text>
          <Text variant="detail">{t('editor.app.short')}</Text>
        </View>
      </View>
    </Shown>
  );
}

function TextView({ block, isSelected, actions }: ViewProps<TextBlock>) {
  const { t } = useI18n();
  const { id, style, markdown } = block;
  const placeholder = t(style === 'quote' ? 'editor.quote.placeholder' : 'editor.text.placeholder');
  if (!isSelected) {
    return (
      <Shown block={block} onPress={() => actions.select(id)}>
        {markdown.trim() ? undefined : <Text tone="muted">{placeholder}</Text>}
      </Shown>
    );
  }
  return (
    // A new look begins again with the text as it is now.
    <TextInputView key={style} block={block} placeholder={placeholder} actions={actions} />
  );
}

function TextInputView({
  block,
  placeholder,
  actions,
}: {
  block: TextBlock;
  placeholder: string;
  actions: BlockActions;
}) {
  // To put back exactly, if the user takes back what was typed.
  const [original] = useState(block);
  return (
    <View className={block.style === 'quote' ? 'border-l-2 border-accent pl-4' : ''}>
      <RichField
        autoFocus
        markdown={original.markdown}
        label={placeholder}
        placeholder={placeholder}
        onActive={actions.activate}
        onChange={(markdown) =>
          replace(
            actions,
            markdown === undefined ? original : changeBlock(original, { markdown }),
            `text ${block.id}`,
          )
        }
      />
    </View>
  );
}

function HeadingView({ block, isSelected, actions }: ViewProps<HeadingBlock>) {
  const { t } = useI18n();
  const [original] = useState(block);
  return (
    <PlainField
      autoFocus={isSelected && !block.markdown}
      markdown={block.markdown}
      label={t('editor.part.heading')}
      placeholder={t('editor.part.heading')}
      multiline
      submitBehavior="blurAndSubmit"
      onFocus={() => actions.select(block.id)}
      onChange={(markdown) =>
        replace(
          actions,
          markdown === original.markdown ? original : changeBlock(original, { markdown }),
          `heading ${block.id}`,
        )
      }
      className="min-h-touch py-2 text-title font-semibold text-ink"
    />
  );
}

function TasksView({ block, actions }: ViewProps<TasksBlock>) {
  const { t } = useI18n();
  const { id, title, rows, list } = block;
  return (
    <View className="rounded-card bg-surface pb-1 pl-4">
      {title ? (
        <PlainField
          markdown={title.markdown}
          label={t('editor.part.heading')}
          placeholder={t('editor.part.heading')}
          multiline
          submitBehavior="blurAndSubmit"
          onFocus={() => actions.select(id)}
          onChange={(markdown) =>
            replace(
              actions,
              changeBlock(block, { title: { ...title, source: undefined, markdown } }),
              `title ${id}`,
            )
          }
          className="min-h-touch pr-4 pt-3 text-title font-semibold text-ink"
        />
      ) : null}
      {rows.map((row, index) => {
        const name = readPlain(row.name);
        const below = [readPlain(row.amount), readPlain(row.detail)].filter(Boolean).join(' · ');
        return (
          <View key={row.id} className="flex-row items-center">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={[name, below, readPlain(row.value)].filter(Boolean).join(', ')}
              onPress={() => actions.openRow(id, row.id)}
              className="min-h-touch flex-1 flex-row items-center gap-3 py-2 active:opacity-60"
            >
              <RowMark isChecked={row.checked} />
              <Tile photo={row.photo} emoji={row.emoji} />
              <View className="flex-1">
                <Text variant={list === 'steps' ? 'strong' : 'body'} tone={name ? 'ink' : 'muted'}>
                  {name || t('editor.row.empty')}
                </Text>
                {below ? (
                  <Text variant="detail" numberOfLines={2}>
                    {below}
                  </Text>
                ) : null}
              </View>
              {row.value ? <Text variant="detail">{readPlain(row.value)}</Text> : null}
            </Pressable>
            <Grip
              sorting={() => ({
                from: index,
                lines: rows.map((other) => (
                  <LineWords
                    key={other.id}
                    icon={<Tile photo={other.photo} emoji={other.emoji} />}
                    words={readPlain(other.name) || t('editor.row.empty')}
                  />
                )),
                onDrop: (to) =>
                  replace(actions, changeBlock(block, { rows: moveItem(rows, index, to) })),
              })}
            />
          </View>
        );
      })}
      <AddRowButton
        label={t(list === 'steps' ? 'editor.row.addStep' : 'editor.row.add')}
        onPress={() => actions.addRow(id)}
      />
    </View>
  );
}

function RowMark({ isChecked }: { isChecked: boolean }) {
  const colors = useThemeColors();
  return (
    <Ionicons
      name={isChecked ? 'checkmark-circle' : 'ellipse-outline'}
      size={22}
      color={isChecked ? colors.accent : colors['ink-muted']}
      accessible={false}
    />
  );
}

/** A line while something is moved: a small picture and the first words. */
export function LineWords({ icon, words }: { icon: ReactNode; words: string }) {
  const colors = useThemeColors();
  return (
    <>
      {icon}
      <Text numberOfLines={1} className="flex-1">
        {words}
      </Text>
      <Ionicons name="reorder-two" size={22} color={colors['ink-muted']} />
    </>
  );
}

const MIN_COLUMN = 104;

function TableView({ block, actions }: ViewProps<TableBlock>) {
  const { t } = useI18n();
  const [width, setWidth] = useState(0);
  const { cells, align } = block;
  /** Rows after these were added just now. */
  const [rowsBefore] = useState(cells.length);
  const column = Math.max(MIN_COLUMN, Math.floor((width - 2) / align.length));
  return (
    <View
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      className="overflow-hidden rounded-card bg-surface"
    >
      <ScrollView horizontal keyboardShouldPersistTaps="handled">
        <View>
          {cells.map((row, rowIndex) => (
            <View
              key={rowIndex}
              className={`flex-row ${rowIndex > 0 ? 'border-t border-line' : ''}`}
            >
              {row.map((cell, index) => (
                <View
                  key={index}
                  style={{ width: column }}
                  className={index > 0 ? 'border-l border-line' : ''}
                >
                  <PlainField
                    markdown={cell}
                    label={t('editor.table.cell', { row: rowIndex + 1, column: index + 1 })}
                    placeholder="…"
                    multiline
                    submitBehavior="blurAndSubmit"
                    autoFocus={index === 0 && rowIndex >= rowsBefore}
                    onFocus={() => actions.select(block.id)}
                    onChange={(markdown) =>
                      actions.change(
                        (blocks) =>
                          blocks.map((other) =>
                            other.id === block.id && other.kind === 'table'
                              ? changeCell(other, rowIndex, index, markdown)
                              : other,
                          ),
                        `cell ${block.id} ${rowIndex} ${index}`,
                      )
                    }
                    className={`min-h-touch flex-1 px-3 py-2 text-body text-ink ${
                      rowIndex === 0 ? 'font-semibold' : ''
                    }`}
                  />
                </View>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

// At the top, and not as tall as the words: the handle has to be at the corner of the photo.
const DIRECTIONS = {
  left: 'flex-row items-start',
  center: 'flex-row items-start justify-center',
  right: 'flex-row-reverse items-start',
};

function PhotoView({ block, isSelected, actions }: ViewProps<PhotoBlock>) {
  const { t } = useI18n();
  const { id, url, alt, side, width, text } = block;
  const [full, setFull] = useState(0);
  /** The field keeps its own text, so it begins again when the words come from elsewhere. */
  const [field, setField] = useState({ key: 0, start: text, now: text });
  if (field.now !== text) setField({ key: field.key + 1, start: text, now: text });
  const hasBeside = side !== 'center' && (text !== '' || isSelected) && width <= MAX_WIDTH_BESIDE;
  return (
    <View
      onLayout={({ nativeEvent }) => setFull(nativeEvent.layout.width)}
      className={`gap-4 ${DIRECTIONS[side]}`}
    >
      {full > 0 ? (
        <Resizable
          // Begins again with the saved width, also after undoing.
          key={`${width} ${side} ${full}`}
          width={width}
          full={full}
          side={side}
          isSelected={isSelected}
          most={text ? MAX_WIDTH_BESIDE : FULL_WIDTH}
          onResize={(changed) =>
            actions.change((blocks) =>
              changePhotoLook(blocks, block, { width: snapWidth(changed, text !== '') }),
            )
          }
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={[t('editor.part.photo'), alt].filter(Boolean).join(': ')}
            onPress={() => actions.pick(id)}
          >
            <Photo url={url} alt={alt} />
          </Pressable>
        </Resizable>
      ) : null}
      {hasBeside ? (
        <View className="flex-1">
          {isSelected ? (
            <RichField
              key={field.key}
              markdown={field.start}
              label={t('editor.photo.beside')}
              placeholder={t('editor.text.placeholder')}
              onActive={actions.activate}
              onChange={(markdown) => {
                const now = markdown === undefined ? field.start : toOneParagraph(markdown);
                setField({ ...field, now });
                actions.change(
                  (blocks) =>
                    blocks.map((other) =>
                      // A field also tells its text when it appears.
                      other.id === id && other.kind === 'photo' && other.text !== now
                        ? changeBlock(other, { text: now })
                        : other,
                    ),
                  `beside ${id}`,
                );
              }}
            />
          ) : (
            <Pressable onPress={() => actions.pick(id)}>
              <View pointerEvents="none">
                <MarkdownView source={text} />
              </View>
            </Pressable>
          )}
        </View>
      ) : null}
    </View>
  );
}

function Photo({ url, alt }: { url: string; alt: string }) {
  const photo = usePhoto(photoIdOf(url));
  if (!photo) return <MarkdownImage url={url} alt={alt} />;
  return (
    <View className="overflow-hidden rounded-card bg-line">
      <Image
        source={photo.uri}
        contentFit="cover"
        style={{ width: '100%', aspectRatio: photo.width / photo.height }}
      />
    </View>
  );
}

type ResizableProps = {
  width: number;
  /** The width of the page, which is 100%. */
  full: number;
  side: PhotoBlock['side'];
  /** The widest it can be, in percent. */
  most: number;
  isSelected: boolean;
  onResize: (width: number) => void;
  children: ReactNode;
};

/** A photo with a handle at its corner. Pulling it makes the photo larger or smaller. */
function Resizable({ width, full, side, most, isSelected, onResize, children }: ResizableProps) {
  const colors = useThemeColors();
  const size = useSharedValue(width);
  // In the middle it grows on both sides, so the finger stays on the handle.
  const factor = (side === 'right' ? -1 : 1) * (side === 'center' ? 2 : 1);
  const style = useAnimatedStyle(() => ({ width: (size.get() / 100) * full }));
  const gesture = Gesture.Pan()
    .minDistance(3)
    .maxPointers(1)
    .onUpdate(({ translationX }) => {
      const wanted = width + ((factor * translationX) / full) * 100;
      size.set(Math.min(most, Math.max(MIN_WIDTH, wanted)));
    })
    .onEnd(() => scheduleOnRN(onResize, size.get()));
  return (
    <Animated.View style={style}>
      {children}
      {isSelected ? (
        <GestureDetector gesture={gesture}>
          <View
            collapsable={false}
            // The sizes below the plan do the same.
            importantForAccessibility="no-hide-descendants"
            className={`absolute -bottom-2 h-touch w-touch items-center justify-center rounded-full border-2 border-accent bg-surface ${
              side === 'right' ? '-left-2' : '-right-2'
            }`}
          >
            <Ionicons
              name="resize"
              size={22}
              color={colors.accent}
              style={
                side === 'right' ? { transform: [{ scaleX: 1 }] } : { transform: [{ scaleX: -1 }] }
              }
            />
          </View>
        </GestureDetector>
      ) : null}
    </Animated.View>
  );
}
