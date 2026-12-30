import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import type { MiniApp } from '@/features/markdown/mini-app';
import type { OnlinePart } from '@/features/markdown/online-part';
import { useThemeColors } from '@/hooks/use-theme-colors';
import type { TranslationKey } from '@/i18n/en';
import { useI18n } from '@/i18n/use-i18n';

import { ONLINE_ICONS, type IconName } from './describe-block';
import type { NewKind } from './editor-state';
import { RowsField } from './sheets';
import { cleanRows, TOOLS, type Tool } from './tool-list';

export type Addition =
  | { kind: NewKind }
  | { kind: 'photo' }
  | { kind: 'online'; part: OnlinePart['kind'] }
  | { kind: 'tool'; tool: Tool };

type Option = { icon: IconName; label: TranslationKey; addition: Addition };

const part = (kind: NewKind | 'photo', icon: IconName): Option => ({
  icon,
  label: `editor.part.${kind}`,
  addition: { kind },
});
const online = (kind: OnlinePart['kind']): Option => ({
  icon: ONLINE_ICONS[kind],
  label: `editor.part.${kind}`,
  addition: { kind: 'online', part: kind },
});

const GROUPS: { title: TranslationKey; options: Option[] }[] = [
  {
    title: 'editor.group.words',
    options: [
      part('text', 'text-outline'),
      part('heading', 'bookmark-outline'),
      part('quote', 'bulb-outline'),
      part('line', 'remove-outline'),
    ],
  },
  {
    title: 'editor.group.plan',
    options: [
      part('checklist', 'checkbox-outline'),
      part('steps', 'footsteps-outline'),
      part('items', 'basket-outline'),
      part('nutrition', 'nutrition-outline'),
      part('facts', 'time-outline'),
    ],
  },
  {
    title: 'editor.group.pictures',
    options: [part('photo', 'image-outline'), part('table', 'grid-outline')],
  },
  {
    title: 'editor.group.online',
    options: [online('map'), online('weather'), online('photos'), online('currency')],
  },
  {
    title: 'editor.group.tools',
    options: TOOLS.map((tool) => ({
      icon: tool.icon,
      label: `tool.${tool.kind}`,
      addition: { kind: 'tool', tool },
    })),
  },
];

type AddSheetProps = { onChoose: (addition: Addition) => void; onClose: () => void };

/** Everything that can be added to a plan. */
export function AddSheet({ onChoose, onClose }: AddSheetProps) {
  const { t } = useI18n();
  const colors = useThemeColors();
  return (
    <Sheet title={t('editor.add')} doneLabel={t('common.cancel')} isDoneQuiet onClose={onClose}>
      {GROUPS.map(({ title, options }) => (
        <View key={title} className="gap-2">
          <Text variant="label" accessibilityRole="header">
            {t(title)}
          </Text>
          <View className="flex-row flex-wrap justify-between gap-y-2">
            {options.map(({ icon, label, addition }) => (
              <Pressable
                key={label}
                accessibilityRole="button"
                onPress={() => onChoose(addition)}
                className="min-h-touch w-[49%] flex-row items-center gap-3 rounded-tile bg-surface px-3 py-3 active:opacity-60"
              >
                <Ionicons name={icon} size={22} color={colors.accent} accessible={false} />
                <Text className="flex-1">{t(label)}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </Sheet>
  );
}

type ToolSheetProps = {
  tool: Tool;
  /** Of this plan, with amounts that can be calculated. */
  ingredients: [string, string][];
  onAdd: (miniApp: MiniApp) => void;
  onClose: () => void;
};

/** What a tool has to know before it is made. */
export function ToolSheet({ tool, ingredients, onAdd, onClose }: ToolSheetProps) {
  const { t, language } = useI18n();
  const name = t(`tool.${tool.kind}`);
  const asked = tool.rows?.(t, ingredients);
  const [title, setTitle] = useState(name);
  const [fields, setFields] = useState(() =>
    Object.fromEntries((tool.fields ?? []).map(({ key, start }) => [key, start])),
  );
  const [rows, setRows] = useState(asked?.start ?? []);
  const [isEmpty, setIsEmpty] = useState(false);

  const add = () => {
    const filled = cleanRows(rows);
    if (asked && filled.length === 0) {
      setIsEmpty(true);
      return;
    }
    onAdd(tool.build(language, { title: title.trim() || name, fields, rows: filled }, t));
    onClose();
  };

  return (
    <Sheet title={name} doneLabel={t('editor.add')} onDone={add} onClose={onClose}>
      <Text tone="muted">{t(`tool.${tool.kind}.body`)}</Text>
      <TextField label={t('tool.title')} value={title} onChangeText={setTitle} maxLength={60} />
      {(tool.fields ?? []).map(({ key, label, isNumber }) => (
        <TextField
          key={key}
          label={t(label)}
          value={fields[key] ?? ''}
          onChangeText={(text) => setFields((now) => ({ ...now, [key]: text }))}
          keyboardType={isNumber ? 'decimal-pad' : 'default'}
          maxLength={30}
        />
      ))}
      {asked ? (
        <RowsField
          label={t(asked.label)}
          names={[t(asked.name), asked.value && t(asked.value)]}
          isNumber={asked.isNumber}
          rows={rows}
          onChange={(changed) => {
            setRows(changed);
            setIsEmpty(false);
          }}
        />
      ) : null}
      {isEmpty ? (
        <Text variant="label" tone="danger" accessibilityLiveRegion="polite">
          {t('tool.empty')}
        </Text>
      ) : null}
    </Sheet>
  );
}
