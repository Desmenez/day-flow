import { useMemo, useSyncExternalStore } from 'react';

import { findPhoto, photosVersion, subscribeToPhotos, type Photo } from './photo-store';

/** One of the user's pictures. The same ID always means the same picture. */
export function usePhoto(id: string | undefined): Photo | undefined {
  // Only a tile with a picture has to look again when one arrives.
  const version = useSyncExternalStore(subscribeToPhotos, () => (id ? photosVersion() : 0));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => (id ? findPhoto(id) : undefined), [id, version]);
}
