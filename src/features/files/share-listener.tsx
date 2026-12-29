import { useEffect } from 'react';
import { Alert, AppState } from 'react-native';

import { useI18n } from '@/i18n/use-i18n';

import { onShare, takeShare } from './incoming-share';
import { useOpenImport } from './use-import';

/** Opens what another app sends to Dayflow. Goes on top of the open screen, which stays. */
export function ShareListener() {
  const { t } = useI18n();
  const openImport = useOpenImport();

  useEffect(() => {
    const receive = () => {
      takeShare((sources) => {
        if (sources.length > 0) openImport(sources);
        else Alert.alert(t('import.shareEmpty.title'), t('import.shareEmpty.body'));
      }).catch((error: unknown) => {
        console.error('Receiving failed', error);
        Alert.alert(t('import.shareEmpty.title'), t('import.shareEmpty.body'));
      });
    };
    // It may have opened the app.
    receive();
    const stopListening = onShare(receive);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') receive();
    });
    return () => {
      stopListening();
      appState.remove();
    };
  }, [openImport, t]);
  return null;
}
