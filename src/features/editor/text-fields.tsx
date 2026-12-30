import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRef, useState, type ComponentProps, type Ref, type RefObject } from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';
import {
  EnrichedTextInput,
  type EnrichedTextInputInstance,
  type OnChangeStateEvent,
} from 'react-native-enriched-html';

import { Text } from '@/components/ui/text';
import { changePlain, readPlain } from '@/features/markdown/blocks/inline-text';
import { readRichText, toRichText } from '@/features/markdown/rich-text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import type { TranslationKey } from '@/i18n/en';
import { useI18n } from '@/i18n/use-i18n';

type PlainFieldProps = Omit<TextInputProps, 'value' | 'defaultValue' | 'onChange'> & {
  /** Markdown, such as "**Mix**". Only its words are shown. */
  markdown: string;
  onChange: (markdown: string) => void;
  /** The name of the field, for screen readers. */
  label: string;
  inputRef?: Ref<TextInput>;
};

/** One line of words. If all of it was bold, it still is after changing it. */
export function PlainField({ markdown, onChange, label, inputRef, ...props }: PlainFieldProps) {
  const colors = useThemeColors();
  // Its own copy: a space at the end is there while typing, but isn't saved.
  const [text, setText] = useState(() => readPlain(markdown));
  const [original] = useState(markdown);
  return (
    <TextInput
      ref={inputRef}
      value={text}
      onChangeText={(value) => {
        setText(value);
        onChange(changePlain(original, value));
      }}
      accessibilityLabel={label}
      placeholderTextColor={colors['ink-muted']}
      selectionColor={colors.accent}
      {...props}
    />
  );
}

/** The same with its name above and a border, for a sheet. */
export function SheetField({ label, ...props }: PlainFieldProps) {
  return (
    <View>
      <Text variant="label" className="mb-1">
        {label}
      </Text>
      <PlainField
        label={label}
        className="min-h-touch rounded-card border border-line bg-surface px-4 py-3 text-body text-ink"
        {...props}
      />
    </View>
  );
}

/** The text field that is being typed in, for the buttons that change how it looks. */
export type ActiveText = {
  /** Empty once the field is gone. Then it can't be asked for anything any more. */
  input: RefObject<EnrichedTextInputInstance | null>;
  state?: OnChangeStateEvent;
};

type Tool = {
  style: 'bold' | 'italic' | 'unorderedList' | 'orderedList';
  icon: ComponentProps<typeof MaterialIcons>['name'];
  label: TranslationKey;
  toggle: (input: EnrichedTextInputInstance) => void;
};

const TOOLS: Tool[] = [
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
];

/** Bold, italic and, where there is room for them, lists. */
export function TextTools({ active, hasLists }: { active?: ActiveText; hasLists: boolean }) {
  const { t } = useI18n();
  const colors = useThemeColors();
  return TOOLS.slice(0, hasLists ? undefined : 2).map(({ style, icon, label, toggle }) => {
    const isOn = active?.state?.[style].isActive ?? false;
    return (
      <Pressable
        key={style}
        accessibilityRole="button"
        accessibilityLabel={t(label)}
        accessibilityState={{ selected: isOn, disabled: !active }}
        disabled={!active}
        onPress={() => active?.input.current && toggle(active.input.current)}
        className={`h-touch w-touch items-center justify-center rounded-tile active:opacity-60 ${
          isOn ? 'bg-selected' : ''
        } ${active ? '' : 'opacity-40'}`}
      >
        <MaterialIcons name={icon} size={24} color={isOn ? colors.accent : colors.ink} />
      </Pressable>
    );
  });
}

type RichFieldProps = {
  markdown: string;
  /** Nothing if it is again what it was at the start, so that this can be kept exactly. */
  onChange: (markdown: string | undefined) => void;
  label: string;
  placeholder: string;
  autoFocus?: boolean;
  /** Runs when it is typed in, when its look changes, and with nothing when it is left. */
  onActive?: (active: ActiveText | undefined) => void;
};

/** Words with their formatting visible, as tall as its content. It keeps its text itself. */
export function RichField({
  markdown,
  onChange,
  label,
  placeholder,
  autoFocus = false,
  onActive,
}: RichFieldProps) {
  const colors = useThemeColors();
  const input = useRef<EnrichedTextInputInstance>(null);
  const [start] = useState(() => {
    const html = toRichText(markdown, []);
    return { html, markdown: readRichText(html).markdown };
  });
  const report = (state?: OnChangeStateEvent) => onActive?.({ input, state });
  return (
    <EnrichedTextInput
      ref={input}
      defaultValue={start.html}
      autoFocus={autoFocus}
      scrollEnabled={false}
      placeholder={placeholder}
      accessibilityLabel={label}
      placeholderTextColor={colors['ink-muted']}
      selectionColor={colors.accent}
      cursorColor={colors.accent}
      onFocus={() => report()}
      onBlur={() => onActive?.(undefined)}
      onChangeState={({ nativeEvent }) => report(nativeEvent)}
      onChangeHtml={({ nativeEvent }) => {
        const read = readRichText(nativeEvent.value).markdown;
        onChange(read === start.markdown ? undefined : read.trimEnd());
      }}
      // The same sizes as the text styles used to show it afterwards.
      style={{
        color: colors.ink,
        fontSize: 16,
        lineHeight: 26,
        minHeight: 48,
        paddingVertical: 10,
      }}
      htmlStyle={{
        a: { color: colors.accent, textDecorationLine: 'underline' },
        code: { color: colors.ink, backgroundColor: colors.line },
        ul: { bulletColor: colors['ink-muted'], bulletSize: 6, marginLeft: 8, gapWidth: 14 },
        ol: { markerColor: colors['ink-muted'], marginLeft: 8, gapWidth: 10 },
      }}
    />
  );
}
