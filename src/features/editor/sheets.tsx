import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { IconButton } from '@/components/ui/icon-button';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import {
  changeBlock,
  changeRow,
  type AppBlock,
  type FactsBlock,
  type OnlineBlock,
  type Row,
  type TableBlock,
  type TasksBlock,
} from '@/features/markdown/blocks/block';
import { readPlain, toOneParagraph } from '@/features/markdown/blocks/inline-text';
import { readOnlinePart, writeOnlinePart, type OnlinePart } from '@/features/markdown/online-part';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import {
  addNutrient,
  changeCell,
  listNutrients,
  removeNutrient,
  type Nutrient,
} from './editor-state';
import { RichField, SheetField, TextTools, type ActiveText } from './text-fields';
import { Tile } from './tile';

type RowSheetProps = {
  list: TasksBlock['list'];
  row: Row;
  /** Other rows have explanations, so this one can have one instead of an amount. */
  hasDetails: boolean;
  isNew: boolean;
  onChange: (row: Row) => void;
  onAskForPhoto: () => void;
  onCopy: () => void;
  onDelete: () => void;
  onClose: () => void;
};

/** Everything about one step or ingredient. */
export function RowSheet(props: RowSheetProps) {
  const { list, row, hasDetails, isNew, onChange, onAskForPhoto, onCopy, onDelete, onClose } =
    props;
  const { t } = useI18n();
  const [original] = useState(row);
  const change = (changes: Parameters<typeof changeRow>[1]) =>
    onChange(changeRow(row, changes, original));
  const [active, setActive] = useState<ActiveText>();
  const hasAmount = list === 'items' || (list === 'plain' && !hasDetails);
  const hasDetail = list !== 'items' || row.detail !== '';
  return (
    <Sheet
      title={t(list === 'steps' ? 'editor.row.step' : 'editor.row.item')}
      onClose={onClose}
      actions={
        <>
          <IconButton icon="trash-outline" label={t('editor.delete')} onPress={onDelete} />
          <IconButton icon="copy-outline" label={t('editor.copy')} onPress={onCopy} />
        </>
      }
    >
      <View className="flex-row items-end gap-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(row.photo ? 'photo.change' : 'photo.add')}
          onPress={onAskForPhoto}
          className="active:opacity-60"
        >
          <Tile photo={row.photo} emoji={row.emoji} size="large" isButton />
        </Pressable>
        <View className="flex-1">
          <SheetField
            label={t('editor.row.name')}
            markdown={row.name}
            onChange={(name) => change({ name })}
            autoFocus={isNew}
            multiline
            submitBehavior="blurAndSubmit"
          />
        </View>
      </View>
      {hasAmount ? (
        <View className="flex-row gap-3">
          <View className="flex-1">
            <SheetField
              label={t('editor.row.amount')}
              markdown={row.amount}
              onChange={(amount) => change({ amount })}
              placeholder={t('editor.row.amount.example')}
            />
          </View>
          {list === 'items' || row.value ? (
            <View className="flex-1">
              <SheetField
                label={t('editor.row.value')}
                markdown={row.value}
                onChange={(value) => change({ value })}
                placeholder={t('editor.row.value.example')}
              />
            </View>
          ) : null}
        </View>
      ) : null}
      {hasDetail ? (
        <View>
          <Text variant="label" className="mb-1">
            {t('editor.row.detail')}
          </Text>
          <View className="rounded-card border border-line bg-surface px-4">
            <RichField
              markdown={original.detail}
              label={t('editor.row.detail')}
              placeholder={t('editor.row.detail.example')}
              onActive={setActive}
              onChange={(detail) =>
                change({
                  detail: detail === undefined ? original.detail : toOneParagraph(detail),
                })
              }
            />
          </View>
          {active ? (
            <View className="mt-1 flex-row">
              <TextTools active={active} hasLists={false} />
            </View>
          ) : null}
        </View>
      ) : null}
      <SheetField
        label={t('editor.row.emoji')}
        markdown={row.emoji}
        onChange={(emoji) => change({ emoji: readPlain(emoji) })}
      />
    </Sheet>
  );
}

const MAX_FACTS = 4;
const MAX_FACT_LENGTH = 24;

type BlockSheetProps<T> = { block: T; onChange: (block: T) => void; onClose: () => void };

export function FactsSheet({ block, onChange, onClose }: BlockSheetProps<FactsBlock>) {
  const { t } = useI18n();
  const change = (at: number, text: string) => {
    const facts = Array.from({ length: Math.max(at + 1, block.facts.length) }, (_fact, index) =>
      index === at ? text : (block.facts[index] ?? ''),
    );
    onChange(changeBlock(block, { facts }));
  };
  return (
    <Sheet title={t('editor.part.facts')} onClose={onClose}>
      <Text tone="muted">{t('editor.facts.body')}</Text>
      {Array.from({ length: MAX_FACTS }, (_field, index) => (
        <TextField
          key={index}
          label={t('editor.facts.one', { number: index + 1 })}
          value={block.facts[index] ?? ''}
          onChangeText={(text) => change(index, text)}
          maxLength={MAX_FACT_LENGTH}
        />
      ))}
    </Sheet>
  );
}

export function NutritionSheet({ block, onChange, onClose }: BlockSheetProps<TableBlock>) {
  const { t } = useI18n();
  const nutrients = listNutrients(block);
  /** Those that came with the plan have a name. A new one asks for it. */
  const [named] = useState(nutrients.length);
  const cellAt = ([row, column]: Nutrient['name']) => block.cells[row]?.[column] ?? '';
  const change = ([row, column]: Nutrient['name'], markdown: string) =>
    onChange(changeCell(block, row, column, markdown));
  return (
    <Sheet title={t('editor.part.nutrition')} onClose={onClose}>
      {nutrients.map((nutrient, index) => {
        const name = readPlain(cellAt(nutrient.name));
        const amount = (
          <SheetField
            label={index < named ? name : t('editor.row.amount')}
            markdown={cellAt(nutrient.amount)}
            onChange={(markdown) => change(nutrient.amount, markdown)}
            selectTextOnFocus
          />
        );
        return (
          // The number of rows says which fields are still about the same row.
          <View key={`${nutrients.length}/${index}`} className="flex-row items-end gap-2">
            {index < named ? null : (
              <View className="flex-1">
                <SheetField
                  label={t('tool.name')}
                  markdown={cellAt(nutrient.name)}
                  onChange={(markdown) => change(nutrient.name, markdown)}
                />
              </View>
            )}
            <View className="flex-1">{amount}</View>
            <IconButton
              icon="close"
              label={`${t('editor.delete')}: ${name}`}
              onPress={() => onChange(removeNutrient(block, nutrient))}
            />
          </View>
        );
      })}
      <AddRowButton
        label={t('editor.nutrition.add')}
        onPress={() => onChange(addNutrient(block))}
      />
    </Sheet>
  );
}

export function AddRowButton({ label, onPress }: { label: string; onPress: () => void }) {
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-touch flex-row items-center gap-2 active:opacity-60"
    >
      <Ionicons name="add" size={22} color={colors.accent} accessible={false} />
      <Text variant="strong" tone="accent" className="shrink">
        {label}
      </Text>
    </Pressable>
  );
}

type OnlineSheetProps = {
  kind: OnlinePart['kind'];
  /** Empty for a new one. */
  block?: OnlineBlock;
  onSave: (part: OnlinePart) => void;
  onClose: () => void;
};

/** The words to look for. They have to make sense, or else the line would be shown as text. */
export function OnlineSheet({ kind, block, onSave, onClose }: OnlineSheetProps) {
  const { t } = useI18n();
  const part = block?.part;
  const [words, setWords] = useState(part && part.kind !== 'currency' ? part.words : '');
  const money = part?.kind === 'currency' ? part : undefined;
  const [amount, setAmount] = useState(String(money?.amount ?? 1));
  const [from, setFrom] = useState(money?.from ?? '');
  const [to, setTo] = useState(money?.to ?? '');
  const [hasProblem, setHasProblem] = useState(false);
  const edit = (set: (text: string) => void) => (text: string) => {
    set(text);
    setHasProblem(false);
  };
  const save = () => {
    const written: OnlinePart =
      kind === 'currency'
        ? { kind, amount: Number(amount.replace(/,/g, '')), from: from.trim(), to: to.trim() }
        : { kind, words: words.replace(/\s+/g, ' ').trim() };
    const read = readOnlinePart(writeOnlinePart(written));
    if (!read) {
      setHasProblem(true);
      return;
    }
    onSave(read);
    onClose();
  };
  const error = hasProblem ? t(`editor.online.${kind}.error`) : undefined;
  return (
    <Sheet
      title={t(`editor.part.${kind}`)}
      doneLabel={t(block ? 'editor.done' : 'editor.add')}
      onDone={save}
      onClose={onClose}
    >
      {kind === 'currency' ? (
        <>
          <TextField
            label={t('editor.row.amount')}
            value={amount}
            onChangeText={edit(setAmount)}
            keyboardType="decimal-pad"
            error={error}
          />
          <View className="flex-row gap-3">
            {[
              { label: t('editor.online.from'), value: from, set: setFrom, example: 'USD' },
              { label: t('editor.online.to'), value: to, set: setTo, example: 'THB' },
            ].map(({ label, value, set, example }) => (
              <View key={example} className="flex-1">
                <TextField
                  label={label}
                  value={value}
                  onChangeText={edit(set)}
                  placeholder={example}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={3}
                />
              </View>
            ))}
          </View>
        </>
      ) : (
        <TextField
          label={t(`editor.online.${kind}.label`)}
          value={words}
          onChangeText={edit(setWords)}
          error={error}
          autoFocus={!block}
          maxLength={100}
          onSubmitEditing={save}
        />
      )}
      <Text tone="muted">{t('editor.online.body')}</Text>
    </Sheet>
  );
}

export function AppSheet({ block, onChange, onClose }: BlockSheetProps<AppBlock>) {
  const { t } = useI18n();
  return (
    <Sheet title={t('editor.part.app')} onClose={onClose}>
      <TextField
        label={t('tool.name')}
        value={block.title}
        onChangeText={(title) => onChange(changeBlock(block, { title }))}
        maxLength={60}
      />
      <Text tone="muted">{t('editor.app.body')}</Text>
    </Sheet>
  );
}

type RowsFieldProps = {
  label: string;
  rows: [string, string][];
  names: [name: string, value: string | undefined];
  isNumber?: boolean;
  onChange: (rows: [string, string][]) => void;
};

/** Rows of a name and something beside it, for a tool. */
export function RowsField({
  label,
  rows,
  names: [name, value],
  isNumber,
  onChange,
}: RowsFieldProps) {
  const { t } = useI18n();
  const colors = useThemeColors();
  const change = (at: number, part: 0 | 1, text: string) =>
    onChange(
      rows.map((row, index) => (index !== at ? row : part === 0 ? [text, row[1]] : [row[0], text])),
    );
  const field = (at: number, part: 0 | 1, title: string, extra: ReactNode = null) => (
    <View className={part === 0 ? 'flex-[1.6]' : 'flex-1'}>
      <TextInput
        value={rows[at]?.[part] ?? ''}
        onChangeText={(text) => change(at, part, text)}
        placeholder={title}
        accessibilityLabel={`${title} ${at + 1}`}
        placeholderTextColor={colors['ink-muted']}
        selectionColor={colors.accent}
        keyboardType={part === 1 && isNumber ? 'decimal-pad' : 'default'}
        className="min-h-touch rounded-card border border-line bg-surface px-4 py-3 text-body text-ink"
      />
      {extra}
    </View>
  );
  return (
    <View className="gap-2">
      <Text variant="label">{label}</Text>
      {rows.map((_row, index) => (
        <View key={index} className="flex-row items-center gap-2">
          {field(index, 0, name)}
          {value ? field(index, 1, value) : null}
          <IconButton
            icon="close"
            label={`${t('editor.delete')} ${index + 1}`}
            onPress={() => onChange(rows.filter((_other, at) => at !== index))}
          />
        </View>
      ))}
      <AddRowButton label={t('editor.row.add')} onPress={() => onChange([...rows, ['', '']])} />
    </View>
  );
}
