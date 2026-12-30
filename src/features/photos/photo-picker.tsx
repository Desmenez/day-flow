import { getStringAsync } from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, View } from 'react-native';

import { ChoiceDialog } from '@/components/ui/choice-dialog';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import {
  choosePhoto,
  savePhoto,
  savePhotoFromLink,
  type PhotoSize,
  type PhotoSource,
} from './choose-photo';
import { readPhotoLink } from './photo-link';
import { PhotoLinkDialog } from './photo-link-dialog';

type PhotoPickerProps = {
  title: string;
  size: PhotoSize;
  /** There is one already, which can be removed. */
  hasPhoto: boolean;
  /** The picture's ID, or nothing to take it away. */
  onPick: (photo: string | undefined) => void;
  onClose: () => void;
};

type Step = 'ask' | 'busy' | { link: string } | 'closed';

/** Asks for a picture and saves Dayflow's own copy of it. Open while on screen. */
export function PhotoPicker({ title, size, hasPhoto, onPick, onClose }: PhotoPickerProps) {
  const { t } = useI18n();
  const colors = useThemeColors();
  const [step, setStep] = useState<Step>('ask');

  useEffect(() => {
    if (step === 'closed') onClose();
    // Only when it is done: the callback may be a new function each time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const choose = async (source: PhotoSource) => {
    setStep('busy');
    try {
      const uri = await choosePhoto(source);
      if (uri === 'denied') Alert.alert(t('photo.denied.title'), t('photo.denied.body'));
      else if (uri) onPick(await savePhoto(uri, size));
    } catch (error) {
      console.error('Adding a photo failed', error);
      Alert.alert(t('photo.failed.title'), t('photo.failed.body'));
    } finally {
      setStep('closed');
    }
  };

  const askForLink = async () => {
    setStep('busy');
    // Only read after the user chose to paste, because Android shows that an app does this.
    const text = await getStringAsync().catch(() => '');
    setStep({ link: readPhotoLink(text) ?? '' });
  };

  if (step === 'closed') return null;
  if (step === 'ask') {
    return (
      <ChoiceDialog
        title={title}
        body={t('photo.body')}
        choices={[
          { label: t('photo.gallery'), onPress: () => void choose('gallery') },
          { label: t('photo.camera'), onPress: () => void choose('camera') },
          { label: t('photo.link'), onPress: () => void askForLink() },
          ...(hasPhoto ? [{ label: t('photo.remove'), onPress: () => onPick(undefined) }] : []),
        ]}
        // A choice sets the next step right after this.
        onClose={() => setStep('closed')}
      />
    );
  }
  if (step === 'busy') {
    // Nothing else can be changed until the picture is in its place.
    return (
      <Modal transparent statusBarTranslucent onRequestClose={() => undefined}>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      </Modal>
    );
  }
  return (
    <PhotoLinkDialog
      initialLink={step.link}
      onAdd={async (link, signal) => {
        const result = await savePhotoFromLink(link, size, signal);
        if ('problem' in result) return result.problem;
        if (!signal.aborted) onPick(result.id);
        return undefined;
      }}
      onClose={() => setStep('closed')}
    />
  );
}
