import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useState, type ComponentProps, type RefObject } from 'react';
import { Pressable, View } from 'react-native';
import {
  EnrichedTextInput,
  type EnrichedTextInputInstance,
  type OnChangeStateEvent,
} from 'react-native-enriched-html';

import { useThemeColors } from '@/hooks/use-theme-colors';
import type { TranslationKey } from '@/i18n/en';
import { useI18n } from '@/i18n/use-i18n';

import { readRichText } from './rich-text';

type Tool = {
  style: 'checkboxList' | 'unorderedList' | 'orderedList' | 'h2' | 'bold' | 'italic';
  icon: ComponentProps<typeof MaterialIcons>['name'];
  label: TranslationKey;
  toggle: (input: EnrichedTextInputInstance) => void;
};

const TOOLS: Tool[] = [
  {
    style: 'checkboxList',
    icon: 'check-box',
    label: 'editor.format.task',
    toggle: (input) => input.toggleCheckboxList(false),
  },
  {
    style: 'unorderedList',
    icon: 'format-list-bulleted',
    label: 'editor.format.bullet',
    toggle: (input) => input.toggleUnorderedList(),
  },
  {
    style: 'orderedList',
    icon: 'format-list-numbered',
    label: 'editor.format.number',
    toggle: (input) => input.toggleOrderedList(),
  },
  {
    style: 'h2',
    icon: 'title',
    label: 'editor.format.heading',
    toggle: (input) => input.toggleH2(),
  },
  {
    style: 'bold',
    icon: 'format-bold',
    label: 'editor.format.bold',
    toggle: (input) => input.toggleBold(),
  },
  {
    style: 'italic',
    icon: 'format-italic',
    label: 'editor.format.italic',
    toggle: (input) => input.toggleItalic(),
  },
];

export type RichTextInputRef = RefObject<EnrichedTextInputInstance | null>;

type RichTextInputProps = {
  /** Its `getHTML` gives the text. The editor keeps the text itself, so it must stay mounted. */
  inputRef: RichTextInputRef;
  /** HTML from `toRichText`. */
  defaultValue: string;
  label: string;
  placeholder: string;
  /** The user typed something. */
  onType: () => void;
  /** The content differs from `defaultValue` for the first time. A tick counts too. */
  onFirstChange: () => void;
  onFocusChange: (isFocused: boolean) => void;
};

/** Text with its formatting visible while writing, and a toolbar below it. */
export function RichTextInput({
  inputRef,
  defaultValue,
  label,
  placeholder,
  onType,
  onFirstChange,
  onFocusChange,
}: RichTextInputProps) {
  const { t } = useI18n();
  const colors = useThemeColors();
  const [state, setState] = useState<OnChangeStateEvent>();
  const [isChanged, setIsChanged] = useState(false);

  // The editor also reports the text it starts with, so the content is compared.
  const checkForChange = (html: string) => {
    if (readRichText(html).markdown === readRichText(defaultValue).markdown) return;
    setIsChanged(true);
    onFirstChange();
  };

  return (
    <View className="flex-1">
      <EnrichedTextInput
        ref={inputRef}
        defaultValue={defaultValue}
        placeholder={placeholder}
        accessibilityLabel={label}
        placeholderTextColor={colors['ink-muted']}
        selectionColor={colors.accent}
        cursorColor={colors.accent}
        onFocus={() => onFocusChange(true)}
        onBlur={() => onFocusChange(false)}
        onChangeText={onType}
        // Writing the HTML takes time, so the editor stops when the answer is known.
        onChangeHtml={
          isChanged ? undefined : ({ nativeEvent }) => checkForChange(nativeEvent.value)
        }
        onChangeState={({ nativeEvent }) => setState(nativeEvent)}
        // The same sizes as the text styles used to show it afterwards.
        style={{
          flex: 1,
          color: colors.ink,
          fontSize: 16,
          lineHeight: 26,
          paddingHorizontal: 20,
          paddingVertical: 12,
        }}
        htmlStyle={{
          h1: { fontSize: 24, bold: true },
          h2: { fontSize: 20, bold: true },
          h3: { fontSize: 16, bold: true },
          a: { color: colors.accent, textDecorationLine: 'underline' },
          code: { color: colors.ink, backgroundColor: colors.line },
          ul: { bulletColor: colors['ink-muted'], bulletSize: 6, marginLeft: 8, gapWidth: 14 },
          ol: { markerColor: colors['ink-muted'], marginLeft: 8, gapWidth: 10 },
          ulCheckbox: { boxColor: colors.accent, boxSize: 20, marginLeft: 0, gapWidth: 12 },
        }}
      />
      <View className="flex-row border-t border-line bg-surface px-2">
        {TOOLS.map(({ style, icon, label: name, toggle }) => {
          const isActive = state?.[style].isActive ?? false;
          return (
            <Pressable
              key={style}
              accessibilityRole="button"
              accessibilityLabel={t(name)}
              accessibilityState={{ selected: isActive }}
              onPress={() => {
                const input = inputRef.current;
                if (!input) return;
                input.focus();
                toggle(input);
              }}
              className="h-touch flex-1 items-center justify-center active:opacity-60"
            >
              <MaterialIcons name={icon} size={24} color={isActive ? colors.accent : colors.ink} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
