import { useCallback, useState, type ReactNode } from 'react';

import { PhotoEditContext, type PhotoPlace } from '@/features/markdown/photo-edit-context';
import { useI18n } from '@/i18n/use-i18n';

import { CoverField } from './cover';
import { PhotoPicker } from './photo-picker';

type PhotoEditingProps = {
  cover: string | undefined;
  /** The picture's ID, or nothing to take it away. The plan itself isn't saved by this. */
  onChange: (place: PhotoPlace, photo: string | undefined) => void;
  /** The plan, whose tasks can be given pictures. */
  children: ReactNode;
};

/** Lets the user add, change and remove the pictures of a plan. */
export function PhotoEditing({ cover, onChange, children }: PhotoEditingProps) {
  const { t } = useI18n();
  const [asked, setAsked] = useState<{ place: PhotoPlace; hasPhoto: boolean }>();
  const ask = useCallback(
    (place: PhotoPlace, hasPhoto: boolean) => setAsked({ place, hasPhoto }),
    [],
  );

  return (
    <PhotoEditContext value={ask}>
      <CoverField photo={cover} onPress={() => ask('cover', cover !== undefined)} />
      {children}
      {asked ? (
        <PhotoPicker
          title={t(asked.place === 'cover' ? 'photo.cover' : 'photo.title')}
          size={asked.place === 'cover' ? 'cover' : 'task'}
          hasPhoto={asked.hasPhoto}
          onPick={(photo) => onChange(asked.place, photo)}
          onClose={() => setAsked(undefined)}
        />
      ) : null}
    </PhotoEditContext>
  );
}
