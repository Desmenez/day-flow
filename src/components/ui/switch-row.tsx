import { Pressable, Switch, View } from 'react-native';

import { useThemeColors } from '@/hooks/use-theme-colors';

import { Text } from './text';

type SwitchRowProps = { label: string; detail?: string; isOn: boolean; onToggle: () => void };

/** A setting that is on or off. */
export function SwitchRow({ label, detail, isOn, onToggle }: SwitchRowProps) {
  const themeColors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: isOn }}
      onPress={onToggle}
      className="min-h-touch flex-row items-center gap-4 rounded-card border border-line bg-surface px-4 py-3 active:bg-canvas"
    >
      <View className="flex-1">
        <Text>{label}</Text>
        {detail ? <Text variant="detail">{detail}</Text> : null}
      </View>
      {/* The row handles taps, so the switch only shows the state. */}
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
        <Switch
          value={isOn}
          trackColor={{ false: themeColors.line, true: themeColors.accent }}
          thumbColor={themeColors[isOn ? 'on-accent' : 'ink-muted']}
        />
      </View>
    </Pressable>
  );
}
