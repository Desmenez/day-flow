import { Directory, File, Paths } from 'expo-file-system';

import { db, sqlite } from '@/db/client';
import { createPhotoRepository, type NewPhoto } from '@/db/repositories/photo-repository';
import { listPhotoIds } from '@/features/markdown/photo-text';

export const photoRepository = createPhotoRepository(db, { readPhotoIds: listPhotoIds });

/** Screens can be open while a picture arrives. */
const subscribers = new Set<() => void>();
let version = 0;
export const photosVersion = (): number => version;
export function subscribeToPhotos(notify: () => void) {
  subscribers.add(notify);
  return () => void subscribers.delete(notify);
}
export function notifyPhotos(): void {
  version += 1;
  subscribers.forEach((notify) => notify());
}

export function addPhoto(photo: NewPhoto): void {
  photoRepository.add(photo);
  notifyPhotos();
}

export type Photo = { uri: string; width: number; height: number };

/**
 * Android draws pictures from files. These are only for that: the database has the pictures, and
 * a file is written again when Android has cleared the cache.
 */
const drawnFolder = () => new Directory(Paths.cache, 'photos');
const drawnFile = (id: string) => new File(drawnFolder(), `${id}.webp`);

/** Nothing if it isn't on this phone, for example in a text from another one. */
export function findPhoto(id: string): Photo | undefined {
  try {
    const details = photoRepository.find(id);
    if (!details) return undefined;
    const file = drawnFile(id);
    // Another size means that Android closed the app while writing it.
    if (!file.exists || file.size !== details.size) {
      const data = photoRepository.readData(id);
      if (!data) return undefined;
      drawnFolder().create({ idempotent: true, intermediates: true });
      file.create({ overwrite: true });
      file.write(data);
    }
    return { uri: file.uri, width: details.width, height: details.height };
  } catch (error) {
    console.error('A photo could not be read', error);
    return undefined;
  }
}

/** Deletes Dayflow's copies of pictures that no plan or history has any more. */
export function removeUnusedPhotos(): void {
  try {
    const removed = photoRepository.removeUnused();
    if (removed.length === 0) return;
    for (const id of removed) {
      const file = drawnFile(id);
      if (file.exists) file.delete();
    }
    // Otherwise the database, and so every backup, keeps its size.
    sqlite.execSync('VACUUM');
  } catch (error) {
    // Nothing is lost. The next start tries again.
    console.error('Unused photos could not be removed', error);
  }
}
