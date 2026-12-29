import { randomUUID } from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import {
  launchCameraAsync,
  launchImageLibraryAsync,
  requestCameraPermissionsAsync,
} from 'expo-image-picker';
import { fetch } from 'expo/fetch';

import { PHOTO_ID_LENGTH } from '@/features/markdown/photo-text';
import { fingerprint } from '@/utils/fingerprint';

import { pictureAddress, type AskedPicture } from './asked-pictures';
import { downloadPhoto, type LinkProblem } from './photo-link';
import { addPhoto } from './photo-store';
import type { MakeResult } from './picture-maker';

export type PhotoSource = 'gallery' | 'camera';

/** The longest side, in pixels: sharp across a phone's screen, or on a tile next to a task. */
const MAX_SIDE = { cover: 1280, task: 640 };
export type PhotoSize = keyof typeof MAX_SIDE;
const QUALITY = 0.75;
/** A picture that has to be made first takes longer than a download. */
const MAKING_TIMEOUT_MS = 90_000;

/** Asks for a picture. Nothing if the user went back. */
export async function choosePhoto(source: PhotoSource): Promise<string | 'denied' | undefined> {
  if (source === 'camera' && !(await requestCameraPermissionsAsync()).granted) return 'denied';
  const launch = source === 'camera' ? launchCameraAsync : launchImageLibraryAsync;
  const { assets } = await launch({ mediaTypes: ['images'], exif: false });
  return assets?.[0]?.uri;
}

/** Downloads a picture once and saves it like any other, so it's there without internet. */
export async function savePhotoFromLink(
  link: string,
  size: PhotoSize,
  signal: AbortSignal,
): Promise<{ id: string } | { problem: LinkProblem }> {
  const result = await downloadPhoto(link, fetch, signal);
  if ('problem' in result) return result;
  try {
    return { id: await savePhoto(keepDownload(result.data), size) };
  } catch (error) {
    console.warn('A download could not be drawn', error);
    return { problem: 'notPicture' };
  }
}

/** Lets the service make a picture that an assistant asked for, and saves it under its ID. */
export async function makePhoto(picture: AskedPicture): Promise<MakeResult> {
  const { signal } = new AbortController();
  const result = await downloadPhoto(pictureAddress(picture), fetch, signal, MAKING_TIMEOUT_MS);
  if ('problem' in result) {
    if (result.retryAfter !== undefined) return { later: result.retryAfter };
    return result.status === undefined ? 'offline' : 'failed';
  }
  try {
    await savePhoto(keepDownload(result.data), picture.size, picture.id);
    return 'made';
  } catch (error) {
    console.warn('A made picture could not be drawn', error);
    return 'failed';
  }
}

function keepDownload(data: Uint8Array): string {
  const file = new File(Paths.cache, `link-${randomUUID()}`);
  file.write(data);
  return file.uri;
}

/**
 * Saves a smaller copy and returns its ID. Drawing it again leaves out everything that a camera
 * writes in the file, such as the place. `knownId` is for a picture that a text refers to already.
 */
export async function savePhoto(uri: string, size: PhotoSize, knownId?: string): Promise<string> {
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
    const id = knownId ?? (await fingerprint(data)).slice(0, PHOTO_ID_LENGTH);
    addPhoto({ id, data, width: saved.width, height: saved.height });
    return id;
  } finally {
    // The picker made a full copy. The user's own picture isn't in this folder.
    for (const file of files) {
      if (file.uri.startsWith(Paths.cache.uri) && file.exists) file.delete();
    }
  }
}
