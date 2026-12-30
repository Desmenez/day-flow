import { setStringAsync } from 'expo-clipboard';
import { strFromU8 } from 'fflate';
import { Alert, ToastAndroid } from 'react-native';

import { ChoiceDialog } from '@/components/ui/choice-dialog';
import { listPhotoIds } from '@/features/markdown/photo-text';
import { useI18n } from '@/i18n/use-i18n';

import { saveToFolder, shareFile, type OutgoingFile } from './file-transfer';

export type ExportRequest = {
  /** What the file has in it. */
  body: string;
  /**
   * The text of a plan, if the file has one. It can then be copied too. Its pictures aren't in
   * the file, and this lets the dialog say so.
   */
  markdown?: string;
  /** Makes the file once the user has chosen where it goes. */
  createFile: () => OutgoingFile;
};

/**
 * Asks whether to share a file or copy its text, and does it. One that isn't a text, such as a
 * ZIP, is saved to a folder instead of copied. Open while on screen.
 */
export function ExportDialog({
  request,
  onShared,
  onClose,
}: {
  request: ExportRequest;
  /** After Android's Share Sheet closes. It doesn't say whether the file was sent. */
  onShared?: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const isText = request.markdown !== undefined;
  const hasPhotos = listPhotoIds(request.markdown ?? '').length > 0;
  const run = async (work: (file: OutgoingFile) => Promise<void>) => {
    try {
      await work(request.createFile());
    } catch (error) {
      console.error('Exporting failed', error);
      Alert.alert(t('common.failed.title'), t('export.failed'));
    }
  };
  const share = async (file: OutgoingFile) => {
    await shareFile(file);
    onShared?.();
  };
  const copy = async () => {
    try {
      // The same as in the file, with its details at the top, so that it can be imported again.
      await setStringAsync(strFromU8(request.createFile().bytes));
      ToastAndroid.show(t('export.copied'), ToastAndroid.SHORT);
    } catch (error) {
      console.error('Copying failed', error);
      Alert.alert(t('common.failed.title'), t('editor.paste.failed'));
    }
  };
  const save = async ({ name, bytes }: OutgoingFile) => {
    const saved = await saveToFolder(name, bytes);
    if (saved) Alert.alert(t('export.saved.title'), t('data.saved.body', { name: saved }));
  };

  return (
    <ChoiceDialog
      title={t(isText ? 'export.title.text' : 'export.title')}
      body={hasPhotos ? `${request.body}\n\n${t('export.noPhotos')}` : request.body}
      choices={[
        { label: t('export.share'), onPress: () => void run(share) },
        isText
          ? { label: t('export.copy'), onPress: () => void copy() }
          : { label: t('export.save'), onPress: () => void run(save) },
      ]}
      onClose={onClose}
    />
  );
}
