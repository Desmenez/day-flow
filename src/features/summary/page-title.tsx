import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/ui/icon-button';
import { useI18n } from '@/i18n/use-i18n';

/** The top of a page with the light of the tabs, which has its own way back. */
export function PageTitle({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View
      className="flex-row items-center gap-3 px-gutter pb-3"
      style={{ paddingTop: insets.top + 8 }}
    >
      <IconButton
        variant="round"
        icon="arrow-back"
        label={t('common.back')}
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      />
      {children}
    </View>
  );
}
