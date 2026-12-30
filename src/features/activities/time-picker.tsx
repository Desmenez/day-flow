import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { IconButton } from '@/components/ui/icon-button';
import { Text } from '@/components/ui/text';
import { Wheel } from '@/components/ui/wheel';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import { readTypedTime } from './read-typed-time';

const pad = (value: number) => String(value).padStart(2, '0');

type TimePickerProps = {
  /** For example "Start time". */
  label: string;
  /** For example "21:37". */
  value: string;
  onChange: (time: string) => void;
};

/** Any minute of the day: two wheels, or typed with the keyboard. */
export function TimePicker({ label, value, onChange }: TimePickerProps) {
  const { t } = useI18n();
  const [isTyping, setIsTyping] = useState(false);
  const [hour = 0, minute = 0] = value.split(':').map(Number);
  const switcher = (
    <IconButton
      icon={isTyping ? 'time-outline' : 'keypad-outline'}
      label={t(isTyping ? 'plan.rollTime' : 'plan.typeTime')}
      onPress={() => setIsTyping(!isTyping)}
    />
  );
  if (isTyping) {
    return <TypedTimeField label={label} value={value} onChange={onChange} switcher={switcher} />;
  }
  return (
    <View className="flex-row items-center justify-center">
      <View className="absolute inset-x-0 h-14 rounded-card bg-surface" />
      <Wheel
        label={`${label}, ${t('plan.hour')}`}
        count={24}
        value={hour}
        onChange={(picked) => onChange(`${pad(picked)}:${pad(minute)}`)}
      />
      <Text variant="heading" accessible={false} maxFontSizeMultiplier={1.2}>
        :
      </Text>
      <Wheel
        label={`${label}, ${t('plan.minute')}`}
        count={60}
        value={minute}
        onChange={(picked) => onChange(`${pad(hour)}:${pad(picked)}`)}
      />
      <View className="absolute right-1">{switcher}</View>
    </View>
  );
}

function TypedTimeField({
  label,
  value,
  onChange,
  switcher,
}: TimePickerProps & { switcher: React.ReactNode }) {
  const { t } = useI18n();
  const colors = useThemeColors();
  const [typed, setTyped] = useState(() => readTypedTime(''));
  // The time from before, as an example of how to write one.
  const [example] = useState(value);
  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-center">
        <TextInput
          autoFocus
          keyboardType="number-pad"
          value={typed.text}
          onChangeText={(text) => {
            const read = readTypedTime(text);
            setTyped(read);
            if (read.time) onChange(read.time);
          }}
          placeholder={example}
          accessibilityLabel={label}
          placeholderTextColor={colors['ink-muted']}
          selectionColor={colors.accent}
          className="h-14 flex-1 rounded-card bg-surface px-14 text-center text-heading font-semibold text-ink"
        />
        <View className="absolute right-1">{switcher}</View>
      </View>
      <Text
        variant="label"
        tone={typed.isWrong ? 'danger' : 'muted'}
        accessibilityLiveRegion={typed.isWrong ? 'polite' : 'none'}
        className="text-center"
      >
        {t(typed.isWrong ? 'plan.typedWrong' : 'plan.typeHint')}
      </Text>
    </View>
  );
}
