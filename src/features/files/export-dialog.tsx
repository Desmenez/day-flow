import { Alert } from 'react-native';

import { ChoiceDialog } from '@/components/ui/choice-dialog';
import { listPhotoIds } from '@/features/markdown/photo-text';
import { useI18n } from '@/i18n/use-i18n';

import { saveToFolder, shareFile, type OutgoingFile } from './file-transfer';

export type ExportRequest = {
  /** What the file has in it. */
  body: string;
  /** The text of a plan. Its pictures aren't in the file, and this lets the dialog say so. */
  markdown?: string;
  /** Makes the file once the user has chosen where it goes. */
  createFile: () => OutgoingFile;
};

/** Asks whether to share a file or save it to a folder, and does it. Open while on screen. */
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
  const save = async ({ name, bytes }: OutgoingFile) => {
    const saved = await saveToFolder(name, bytes);
    if (saved) Alert.alert(t('export.saved.title'), t('data.saved.body', { name: saved }));
  };

  return (
    <ChoiceDialog
      title={t('export.title')}
      body={hasPhotos ? `${request.body}\n\n${t('export.noPhotos')}` : request.body}
      choices={[
        { label: t('export.share'), onPress: () => void run(share) },
        { label: t('export.save'), onPress: () => void run(save) },
      ]}
      onClose={onClose}
    />
  );
}
