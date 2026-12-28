import { Alert } from 'react-native';

import type { Translate } from '@/i18n/use-i18n';

/** Runs a save and tells the user if it fails. Returns whether it worked. */
export function attempt(t: Translate, save: () => void): boolean {
  try {
    save();
    return true;
  } catch (error) {
    console.error('Saving failed', error);
    Alert.alert(t('common.failed.title'), t('common.failed.body'));
    return false;
  }
}
