import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { HeaderButton } from '@/components/ui/header-button';
import { IconButton } from '@/components/ui/icon-button';
import type { Block } from '@/features/markdown/blocks/block';
import { FULL_WIDTH } from '@/features/markdown/photo-look';
import { useKeyboardVisible } from '@/hooks/use-keyboard-visible';
import type { TranslationKey } from '@/i18n/en';
import { useI18n } from '@/i18n/use-i18n';

import type { BlockActions } from './block-view';
import {
  changeLook,
  changePhotoLook,
  changeTable,
  copyBlock,
  insertBelow,
  lookOf,
  moveItem,
  putBelow,
  putBeside,
  replaceBlock,
  type TableChange,
  type TextLook,
} from './editor-state';
import { TextTools, type ActiveText } from './text-fields';

type BlockToolsProps = {
  block: Block;
  blocks: Block[];
  active: ActiveText | undefined;
  actions: BlockActions;
  onAdd: () => void;
  onAskForPhoto: () => void;
  /** Selects and shows another block, or none. Nothing is typed in any more. */
  onSelect: (id: string | undefined) => void;
};

/** What can be done with the selected part, at the bottom of the page. */
export function BlockTools(props: BlockToolsProps) {
  const { block, blocks, active, actions, onAdd, onSelect } = props;
  const { t } = useI18n();
  const isTyping = useKeyboardVisible();
  const at = blocks.findIndex(({ id }) => id === block.id);
  const move = (to: number) => {
    actions.change((now) => moveItem(now, at, to));
    onSelect(block.id);
  };
  const copy = () => {
    const copied = copyBlock(block);
    actions.change((now) => insertBelow(now, block.id, copied));
    onSelect(copied.id);
  };
  const own = <OwnTools {...props} />;
  const done = <HeaderButton label={t('editor.done')} onPress={() => onSelect(undefined)} />;

  // The keyboard leaves room for one line.
  if (isTyping) {
    return (
      <View className="flex-row items-center">
        <Line>{own}</Line>
        {active ? <TextTools active={active} hasLists={hasLists(block)} /> : null}
        {done}
      </View>
    );
  }
  return (
    <>
      <Line>{own}</Line>
      <View className="flex-row items-center justify-between">
        <IconButton
          icon="arrow-up"
          label={t('editor.up')}
          isDisabled={at <= 0}
          onPress={() => move(at - 1)}
        />
        <IconButton
          icon="arrow-down"
          label={t('editor.down')}
          isDisabled={at === blocks.length - 1}
          onPress={() => move(at + 1)}
        />
        <IconButton icon="add" label={t('editor.addBelow')} onPress={onAdd} />
        <IconButton
          icon="copy-outline"
          label={t('editor.copy')}
          // Two of the same mini app would share what is entered in them.
          isDisabled={block.kind === 'app'}
          onPress={copy}
        />
        <IconButton
          icon="trash-outline"
          label={t('editor.delete')}
          onPress={() => {
            actions.change((now) => replaceBlock(now, block.id, []));
            onSelect(undefined);
          }}
        />
        {done}
      </View>
    </>
  );
}

const hasLists = (block: Block) => block.kind === 'text' && block.style !== 'quote';

function Line({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      horizontal
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
      className="shrink grow"
      contentContainerClassName="items-center gap-2 py-1"
    >
      {children}
    </ScrollView>
  );
}

const LOOKS: TextLook[] = ['text', 'heading', 'quote'];
const WIDTHS: [TranslationKey, number][] = [
  ['editor.photo.small', 33],
  ['editor.photo.medium', 50],
  ['editor.photo.large', 75],
  ['editor.photo.full', FULL_WIDTH],
];
const TABLE_CHANGES: TableChange[] = ['addRow', 'removeRow', 'addColumn', 'removeColumn'];

/** Those that only this kind of part has. */
function OwnTools({ block, actions, onAskForPhoto }: BlockToolsProps) {
  const { t } = useI18n();
  const { id } = block;
  switch (block.kind) {
    case 'text':
    case 'heading':
      // A list typed as text stays one.
      if (!lookOf(block)) return null;
      return LOOKS.map((look) => (
        <Chip
          key={look}
          label={t(`editor.part.${look}`)}
          selected={look === lookOf(block)}
          onPress={() =>
            actions.change((blocks) => replaceBlock(blocks, id, [changeLook(block, look)]))
          }
        />
      ));
    case 'table':
      if (block.isNutrition) break;
      return TABLE_CHANGES.map((change) => (
        <Chip
          key={change}
          label={t(`editor.table.${change}`)}
          selected={false}
          onPress={() =>
            actions.change((blocks) => replaceBlock(blocks, id, [changeTable(block, change)]))
          }
        />
      ));
    case 'photo': {
      const { side, width, text } = block;
      const change = (look: Parameters<typeof changePhotoLook>[2]) =>
        actions.change((blocks) => changePhotoLook(blocks, block, look));
      return (
        <>
          {WIDTHS.map(([label, wide]) => (
            <Chip
              key={wide}
              label={t(label)}
              selected={width === wide}
              onPress={() => change({ width: wide })}
            />
          ))}
          {(['left', 'center', 'right'] as const).map((place) => (
            <Chip
              key={place}
              label={t(`editor.photo.${place}`)}
              selected={side === place}
              onPress={() => change({ side: place })}
            />
          ))}
          <Chip
            label={t(text ? 'editor.photo.wordsBelow' : 'editor.photo.wordsBeside')}
            selected={false}
            onPress={() => actions.change((blocks) => (text ? putBelow : putBeside)(blocks, block))}
          />
          <Chip label={t('photo.change')} selected={false} onPress={onAskForPhoto} />
        </>
      );
    }
    case 'line':
    case 'kept':
    case 'tasks':
      return null;
  }
  return <Chip label={t('editor.open')} selected={false} onPress={() => actions.open(id)} />;
}
