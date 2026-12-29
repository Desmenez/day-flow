import { getStringAsync } from 'expo-clipboard';
import { useCallback, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Modal, View } from 'react-native';

import { ChoiceDialog } from '@/components/ui/choice-dialog';
import { PhotoEditContext, type PhotoPlace } from '@/features/markdown/photo-edit-context';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import { choosePhoto, savePhoto, savePhotoFromLink, type PhotoSource } from './choose-photo';
import { CoverField } from './cover';
import { readPhotoLink } from './photo-link';
import { PhotoLinkDialog } from './photo-link-dialog';

type PhotoEditingProps = {
  cover: string | undefined;
  /** The picture's ID, or nothing to take it away. The plan itself isn't saved by this. */
  onChange: (place: PhotoPlace, photo: string | undefined) => void;
  /** The plan, whose tasks can be given pictures. */
  children: ReactNode;
};

const sizeFor = (place: PhotoPlace) => (place === 'cover' ? 'cover' : 'task');

/** Lets the user add, change and remove the pictures of a plan. */
export function PhotoEditing({ cover, onChange, children }: PhotoEditingProps) {
  const { t } = useI18n();
  const colors = useThemeColors();
  const [asked, setAsked] = useState<{ place: PhotoPlace; hasPhoto: boolean }>();
  const [linkAsked, setLinkAsked] = useState<{ place: PhotoPlace; copied: string }>();
  const [isBusy, setIsBusy] = useState(false);
  const ask = useCallback(
    (place: PhotoPlace, hasPhoto: boolean) => setAsked({ place, hasPhoto }),
    [],
  );

  const choose = async (place: PhotoPlace, source: PhotoSource) => {
    setIsBusy(true);
    try {
      const uri = await choosePhoto(source);
      if (uri === 'denied') Alert.alert(t('photo.denied.title'), t('photo.denied.body'));
      else if (uri) onChange(place, await savePhoto(uri, sizeFor(place)));
    } catch (error) {
      console.error('Adding a photo failed', error);
      Alert.alert(t('photo.failed.title'), t('photo.failed.body'));
    } finally {
      setIsBusy(false);
    }
  };

  const askForLink = async (place: PhotoPlace) => {
    // Only read after the user chose to paste, because Android shows that an app does this.
    const text = await getStringAsync().catch(() => '');
    setLinkAsked({ place, copied: readPhotoLink(text) ?? '' });
  };

  return (
    <PhotoEditContext value={ask}>
      <CoverField photo={cover} onPress={() => ask('cover', cover !== undefined)} />
      {children}
      {asked ? (
        <ChoiceDialog
          title={t(asked.place === 'cover' ? 'photo.cover' : 'photo.title')}
          body={t('photo.body')}
          choices={[
            { label: t('photo.gallery'), onPress: () => void choose(asked.place, 'gallery') },
            { label: t('photo.camera'), onPress: () => void choose(asked.place, 'camera') },
            { label: t('photo.link'), onPress: () => void askForLink(asked.place) },
            ...(asked.hasPhoto
              ? [{ label: t('photo.remove'), onPress: () => onChange(asked.place, undefined) }]
              : []),
          ]}
          onClose={() => setAsked(undefined)}
        />
      ) : null}
      {linkAsked ? (
        <PhotoLinkDialog
          initialLink={linkAsked.copied}
          onAdd={async (link, signal) => {
            const { place } = linkAsked;
            const result = await savePhotoFromLink(link, sizeFor(place), signal);
            if ('problem' in result) return result.problem;
            if (!signal.aborted) onChange(place, result.id);
            return undefined;
          }}
          onClose={() => setLinkAsked(undefined)}
        />
      ) : null}
      {/* Nothing else can be changed until the picture is in its place. */}
      {isBusy ? (
        <Modal transparent statusBarTranslucent onRequestClose={() => undefined}>
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color={colors.accent} />
          </View>
        </Modal>
      ) : null}
    </PhotoEditContext>
  );
}
