import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRef, useState, type ComponentProps } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { useThemeColors } from '@/hooks/use-theme-colors';
import type { TranslationKey } from '@/i18n/en';
import { useI18n } from '@/i18n/use-i18n';

import { formatText, type Format, type TextSelection } from './format-text';

const TOOLS: {
  format: Format;
  icon: ComponentProps<typeof MaterialIcons>['name'];
  label: TranslationKey;
}[] = [
  { format: 'task', icon: 'check-box', label: 'editor.format.task' },
  { format: 'bullet', icon: 'format-list-bulleted', label: 'editor.format.bullet' },
  { format: 'number', icon: 'format-list-numbered', label: 'editor.format.number' },
  { format: 'heading', icon: 'title', label: 'editor.format.heading' },
  { format: 'bold', icon: 'format-bold', label: 'editor.format.bold' },
];

const TOP: TextSelection = { start: 0, end: 0 };

type MarkdownInputProps = {
  value: string;
  onChange: (value: string) => void;
  onFocusChange?: (isFocused: boolean) => void;
  /** Android otherwise opens a long text at its end. */
  startsAtTop?: boolean;
};

export function MarkdownInput(props: MarkdownInputProps) {
  const { value, onChange, onFocusChange, startsAtTop = false } = props;
  const { t } = useI18n();
  const themeColors = useThemeColors();
  const input = useRef<TextInput>(null);
  const selection = useRef<TextSelection>(
    startsAtTop ? TOP : { start: value.length, end: value.length },
  );
  // Set only when opening, and while moving the cursor after a toolbar press. Controlling the
  // selection all the time makes typing jump on Android.
  const [forcedSelection, setForcedSelection] = useState(startsAtTop ? TOP : undefined);

  const apply = (format: Format) => {
    const result = formatText(value, selection.current, format);
    selection.current = result.selection;
    onChange(result.text);
    setForcedSelection(result.selection);
    input.current?.focus();
  };

  return (
    <View className="flex-1">
      <TextInput
        ref={input}
        multiline
        value={value}
        onChangeText={onChange}
        onFocus={() => onFocusChange?.(true)}
        onBlur={() => onFocusChange?.(false)}
        selection={forcedSelection}
        onSelectionChange={({ nativeEvent }) => {
          selection.current = nativeEvent.selection;
          setForcedSelection(undefined);
        }}
        placeholder={t('editor.markdown.placeholder')}
        accessibilityLabel={t('editor.mode.write')}
        placeholderTextColor={themeColors['ink-muted']}
        selectionColor={themeColors.accent}
        textAlignVertical="top"
        autoCorrect={false}
        className="flex-1 px-gutter py-4 text-body text-ink"
      />
      <View className="flex-row border-t border-line bg-surface px-2">
        {TOOLS.map(({ format, icon, label }) => (
          <Pressable
            key={format}
            accessibilityRole="button"
            accessibilityLabel={t(label)}
            onPress={() => apply(format)}
            className="h-touch flex-1 items-center justify-center active:opacity-60"
          >
            <MaterialIcons name={icon} size={24} color={themeColors.ink} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}
