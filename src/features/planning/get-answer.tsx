import Ionicons from '@expo/vector-icons/Ionicons';
import { ScrollView, View } from 'react-native';

import { BottomBar } from '@/components/ui/bottom-bar';
import { Button } from '@/components/ui/button';
import { HeaderButton } from '@/components/ui/header-button';
import { Appear } from '@/components/ui/motion';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

/** How the question left Dayflow. */
export type Asked = 'shared' | 'copied';

type GetAnswerProps = {
  asked: Asked;
  request: string;
  onPaste: () => void;
  onAskAgain: () => void;
};

/** What to do in the AI app, and the way back from it. */
export function GetAnswer({ asked, request, onPaste, onAskAgain }: GetAnswerProps) {
  const { t } = useI18n();
  const colors = useThemeColors();
  const steps = [
    { title: t(`ai.step.${asked}`), detail: t(`ai.step.${asked}.detail`) },
    { title: t('ai.step.copy'), detail: t('ai.step.copy.detail') },
    { title: t('ai.step.back') },
  ];
  return (
    <>
      <ScrollView className="flex-1" contentContainerClassName="gap-5 px-gutter pb-12 pt-2">
        <View className="gap-1">
          <Text variant="heading" accessibilityRole="header">
            {t('ai.answer.title')}
          </Text>
          <Text tone="muted" numberOfLines={2}>
            {request.trim()}
          </Text>
        </View>
        <View className="gap-3">
          {steps.map(({ title, detail }, index) => (
            <Appear key={title} index={index}>
              <View className="flex-row gap-4 rounded-card bg-surface p-4">
                <View className="h-8 w-8 items-center justify-center rounded-full bg-selected">
                  {index === 0 && asked === 'shared' ? (
                    <Ionicons name="checkmark" size={18} color={colors.accent} />
                  ) : (
                    <Text variant="strong" tone="accent">
                      {index + 1}
                    </Text>
                  )}
                </View>
                <View className="flex-1 justify-center gap-0.5">
                  <Text variant="strong">{title}</Text>
                  {detail ? <Text variant="detail">{detail}</Text> : null}
                </View>
              </View>
            </Appear>
          ))}
        </View>
      </ScrollView>
      <BottomBar>
        <Button label={t('ai.answer.paste')} icon="clipboard-outline" isLarge onPress={onPaste} />
        <HeaderButton label={t('ai.answer.again')} onPress={onAskAgain} />
      </BottomBar>
    </>
  );
}
