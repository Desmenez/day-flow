import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { gradient, stop } from '@/components/ui/gradients';
import { Appear } from '@/components/ui/motion';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

type StartOptionsProps = {
  onPlanWithAi: () => void;
  onChooseTemplate: () => void;
  /** The page without these ways to begin, and nothing on it yet. */
  onStartBlank: () => void;
};

/** What to do on an empty page: an AI first, and two other ways below it. */
export function StartOptions({ onPlanWithAi, onChooseTemplate, onStartBlank }: StartOptionsProps) {
  const { t } = useI18n();
  const colors = useThemeColors();
  return (
    <View className="gap-3 px-4 pt-2">
      <Appear>
        <View
          className="gap-3 overflow-hidden rounded-[28px] bg-next p-5"
          style={gradient(
            `linear-gradient(135deg, ${stop(colors.next, 1, 0)}, ${stop(colors['next-end'], 1, 100)})`,
          )}
        >
          <View className="flex-row items-center gap-2.5">
            <Ionicons name="sparkles" size={22} color={colors['on-next']} accessible={false} />
            <Text variant="title" tone="on-next" accessibilityRole="header" className="flex-1">
              {t('own.ai.title')}
            </Text>
          </View>
          <Text tone="on-next">{t('own.ai.body')}</Text>
          <Button label={t('own.ai.start')} variant="next" onPress={onPlanWithAi} />
        </View>
      </Appear>
      <Text variant="label" className="px-1 pt-3">
        {t('own.yourself')}
      </Text>
      <Appear index={1}>
        <Option
          icon="library-outline"
          title={t('own.fromLibrary')}
          detail={t('own.fromLibrary.detail')}
          onPress={onChooseTemplate}
        />
      </Appear>
      <Appear index={2}>
        <Option
          icon="create-outline"
          title={t('own.blank')}
          detail={t('own.blank.detail')}
          onPress={onStartBlank}
        />
      </Appear>
    </View>
  );
}

type OptionProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  detail: string;
  onPress: () => void;
};

function Option({ icon, title, detail, onPress }: OptionProps) {
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
      onPress={onPress}
      className="min-h-[64px] flex-row items-center gap-4 rounded-card bg-surface px-4 py-3 active:opacity-60"
    >
      <Ionicons name={icon} size={24} color={colors.accent} accessible={false} />
      <View className="flex-1">
        <Text variant="strong">{title}</Text>
        <Text variant="detail">{detail}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors['ink-muted']} accessible={false} />
    </Pressable>
  );
}

type TitledOptionsProps = Pick<StartOptionsProps, 'onPlanWithAi'> & { onAddStep: () => void };

/** The same once there is a title, which the AI then gets. */
export function TitledOptions({ onPlanWithAi, onAddStep }: TitledOptionsProps) {
  const { t } = useI18n();
  const colors = useThemeColors();
  return (
    <View className="gap-3 px-4 pt-1">
      <Pressable
        accessibilityRole="button"
        onPress={onPlanWithAi}
        className="min-h-[52px] flex-row items-center gap-3 rounded-card border border-accent px-4 py-2 active:opacity-60"
      >
        <Ionicons name="sparkles-outline" size={20} color={colors.accent} accessible={false} />
        <Text variant="strong" className="flex-1">
          {t('own.ai.steps')}
        </Text>
        <Ionicons name="chevron-forward" size={18} color={colors.accent} accessible={false} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={onAddStep}
        className="min-h-[52px] flex-row items-center gap-3 rounded-card bg-surface px-4 py-2 active:opacity-60"
      >
        <Ionicons name="add" size={22} color={colors.accent} accessible={false} />
        <Text variant="strong" tone="accent" className="flex-1">
          {t('editor.row.addStep')}
        </Text>
      </Pressable>
    </View>
  );
}
