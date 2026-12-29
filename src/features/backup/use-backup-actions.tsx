import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Alert } from 'react-native';

import { ExportDialog } from '@/features/files/export-dialog';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';

import { backUp, chooseFolder, countSendFromNow, isCurrentFolder, setFolder } from './backup-store';
import { copyFile, hasData } from './saved-copy';
import { useDescribeSaved } from './use-describe-saved';

/** What the user can do about backups, from Settings and from a notice. Put `dialog` on the screen. */
export function useBackupActions() {
  const { t } = useI18n();
  const router = useRouter();
  const timeZone = useTimeZone();
  const describeSaved = useDescribeSaved(timeZone);
  const [isBusy, setIsBusy] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const run = async (work: () => Promise<void>) => {
    setIsBusy(true);
    try {
      await work();
    } catch (error) {
      console.error('Backing up failed', error);
      Alert.alert(t('common.failed.title'), t('backup.failed.body'));
    } finally {
      setIsBusy(false);
    }
  };

  const save = async () => {
    const result = await backUp();
    if (result === 'saved' || result === 'upToDate') {
      Alert.alert(t('backup.done.title'), t(`backup.done.${result}`));
    } else if (result === 'nothingToSave') {
      Alert.alert(t('backup.empty.title'), t('backup.empty.body'));
    } else if (result !== 'off') {
      Alert.alert(t(`backup.${result}.title`), t(`backup.${result}.body`));
    }
  };

  const startWith = (address: string, foundName?: string) => {
    setFolder(address, foundName);
    // Nothing to save yet is normal on a new phone, and needs no message.
    return hasData() ? save() : Promise.resolve();
  };

  const choose = async () => {
    const chosen = await chooseFolder();
    if (!chosen) return;
    const { address, isUsable, copies } = chosen;
    if (!isUsable) {
      Alert.alert(t('backup.unusable.title'), t('backup.unusable.body'));
      return;
    }
    const newest = copies[0];
    if (isCurrentFolder(address)) {
      await save();
      return;
    }
    if (!newest) {
      await startWith(address);
      return;
    }
    // Perhaps a new phone, or Dayflow was installed again. Only automatic copies get deleted later.
    const foundName = copies.find(({ kind }) => kind === 'automatic')?.name;
    Alert.alert(
      t('backup.found.title'),
      t('backup.found.body', { count: copies.length, newest: describeSaved(newest.savedAt) }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('backup.found.continue'),
          onPress: () => void run(() => startWith(address, foundName)),
        },
        {
          text: t('backup.found.restore'),
          onPress: () => {
            setFolder(address, foundName);
            router.navigate('/backups');
          },
        },
      ],
    );
  };

  const dialog: ReactNode = isSending ? (
    <ExportDialog
      request={{ body: t('backup.send.body'), createFile: copyFile }}
      onShared={countSendFromNow}
      onClose={() => setIsSending(false)}
    />
  ) : null;

  return {
    isBusy,
    dialog,
    backUpNow: () => void run(save),
    chooseFolder: () => void run(choose),
    send: () => setIsSending(true),
  };
}
