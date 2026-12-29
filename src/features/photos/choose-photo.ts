import { File, Paths } from 'expo-file-system';
import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import {
  launchCameraAsync,
  launchImageLibraryAsync,
  requestCameraPermissionsAsync,
} from 'expo-image-picker';

import { PHOTO_ID_LENGTH } from '@/features/markdown/photo-text';
import { fingerprint } from '@/utils/fingerprint';

import { photoRepository } from './photo-store';

export type PhotoSource = 'gallery' | 'camera';

/** The longest side, in pixels: sharp across a phone's screen, or on a tile next to a task. */
const MAX_SIDE = { cover: 1280, task: 640 };
export type PhotoSize = keyof typeof MAX_SIDE;
const QUALITY = 0.75;

/** Asks for a picture. Nothing if the user went back. */
export async function choosePhoto(source: PhotoSource): Promise<string | 'denied' | undefined> {
  if (source === 'camera' && !(await requestCameraPermissionsAsync()).granted) return 'denied';
  const launch = source === 'camera' ? launchCameraAsync : launchImageLibraryAsync;
  const { assets } = await launch({ mediaTypes: ['images'], exif: false });
  return assets?.[0]?.uri;
}

/**
 * Saves a smaller copy and returns its ID. Drawing it again leaves out everything that a camera
 * writes in the file, such as the place.
 */
export async function savePhoto(uri: string, size: PhotoSize): Promise<string> {
  const side = MAX_SIDE[size];
  const files = [new File(uri)];
  try {
    // Reads it at this size, because a large photo might not fit in memory.
    const image = await Image.loadAsync({ uri }, { maxWidth: side, maxHeight: side });
    const drawn = await ImageManipulator.manipulate(image).renderAsync();
    const saved = await drawn.saveAsync({ format: SaveFormat.WEBP, compress: QUALITY });
    const file = new File(saved.uri);
    files.push(file);
    const data = await file.bytes();
    const id = (await fingerprint(data)).slice(0, PHOTO_ID_LENGTH);
    photoRepository.add({ id, data, width: saved.width, height: saved.height });
    return id;
  } finally {
    // The picker made a full copy. The user's own picture isn't in this folder.
    for (const file of files) {
      if (file.uri.startsWith(Paths.cache.uri) && file.exists) file.delete();
    }
  }
}
