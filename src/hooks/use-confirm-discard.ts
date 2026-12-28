import { useNavigation, usePreventRemove } from 'expo-router/react-navigation';
import { Alert } from 'react-native';

import { useI18n } from '@/i18n/use-i18n';

/**
 * Asks before unsaved changes are lost. The guard stays on after saving and lets the screen close:
 * turning it off at that moment updates the header of a closed screen, which crashes Android.
 */
export function useConfirmDiscard(hasChanges: boolean, isSaved: boolean) {
  const { t } = useI18n();
  const navigation = useNavigation();

  usePreventRemove(hasChanges, ({ data }) => {
    if (isSaved) {
      navigation.dispatch(data.action);
      return;
    }
    Alert.alert(t('editor.discard.title'), t('editor.discard.body'), [
      { text: t('editor.discard.keep'), style: 'cancel' },
      {
        text: t('editor.discard.confirm'),
        style: 'destructive',
        onPress: () => navigation.dispatch(data.action),
      },
    ]);
  });
}
