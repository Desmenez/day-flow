import { useMemo } from 'react';

import { findPhoto, type Photo } from './photo-store';

/** One of the user's pictures. The same ID always means the same picture. */
export const usePhoto = (id: string | undefined): Photo | undefined =>
  useMemo(() => (id ? findPhoto(id) : undefined), [id]);
