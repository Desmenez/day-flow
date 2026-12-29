import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import { getReadyTemplates } from './ready-templates';

/** Above the user's own templates: the way to the ready-made ones. */
export function ReadyBanner() {
  const { t, language } = useI18n();
  const router = useRouter();
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push('/template/ready')}
      className="mx-gutter mb-2 mt-1 flex-row items-center gap-4 rounded-card bg-surface p-4 active:opacity-60"
    >
      <View className="h-10 w-10 items-center justify-center rounded-full bg-selected">
        <Ionicons name="sparkles" size={18} color={colors.accent} accessible={false} />
      </View>
      <View className="flex-1">
        <Text variant="strong">{t('ready.title')}</Text>
        <Text variant="detail">
          {t('ready.banner', { count: getReadyTemplates(language).length })}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors['ink-muted']} accessible={false} />
    </Pressable>
  );
}
