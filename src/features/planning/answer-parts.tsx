import { useState } from 'react';
import { View } from 'react-native';

import { MoreButton } from '@/components/ui/more-button';
import { SwitchRow } from '@/components/ui/switch-row';
import { Text } from '@/components/ui/text';
import { setWantsMiniApps, useWantsMiniApps } from '@/features/mini-apps/mini-apps-wanted';
import { setWantsOnline, useWantsOnline } from '@/features/online/online-wanted';
import { setWantsPictures, useWantsPictures } from '@/features/photos/picture-store';
import { useI18n } from '@/i18n/use-i18n';

/** What an answer may have besides text. How each works, and what is sent where, is one tap away. */
export function AnswerParts() {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const hasMiniApps = useWantsMiniApps();
  const hasOnline = useWantsOnline();
  const hasPictures = useWantsPictures();
  const parts = [
    { key: 'pictures', isOn: hasPictures, set: setWantsPictures },
    { key: 'online', isOn: hasOnline, set: setWantsOnline },
    { key: 'miniApps', isOn: hasMiniApps, set: setWantsMiniApps },
  ] as const;

  return (
    <View className="gap-3">
      <Text variant="label" accessibilityRole="header">
        {t('ai.parts')}
      </Text>
      <View className="overflow-hidden rounded-card border border-line bg-surface">
        {parts.map(({ key, isOn, set }) => (
          <View key={key} className="border-b border-line">
            <SwitchRow
              label={t(`ai.${key}`)}
              detail={t(`ai.${key}.short`)}
              isOn={isOn}
              onToggle={() => set(!isOn)}
              isInGroup
            />
          </View>
        ))}
        <View className="px-4">
          <MoreButton
            label={t(isOpen ? 'common.less' : 'ai.parts.more')}
            isOpen={isOpen}
            onPress={() => setIsOpen(!isOpen)}
          />
          {isOpen ? (
            <View className="gap-4 pb-4">
              {parts.map(({ key }) => (
                <View key={key}>
                  <Text variant="label" tone="ink">
                    {t(`ai.${key}`)}
                  </Text>
                  <Text variant="detail">{t(`ai.${key}.detail`)}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}
