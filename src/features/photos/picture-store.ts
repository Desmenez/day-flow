import Storage from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { createKeptSwitch } from '@/utils/kept-switch';

import { type AskedPicture } from './asked-pictures';
import { makePhoto } from './choose-photo';
import { notifyPhotos, photoRepository, subscribeToPhotos } from './photo-store';
import { createPictureMaker, type WaitingPicture } from './picture-maker';

/** What this phone still has to do, so it isn't in the database or in backups. */
const WAITING_KEY = 'waiting-pictures';

function load(): WaitingPicture[] {
  try {
    return JSON.parse(Storage.getItemSync(WAITING_KEY) ?? '[]') as WaitingPicture[];
  } catch (error) {
    console.warn('The waiting pictures could not be read', error);
    return [];
  }
}

function save(waiting: WaitingPicture[]): void {
  try {
    Storage.setItemSync(WAITING_KEY, JSON.stringify(waiting));
  } catch (error) {
    console.warn('The waiting pictures could not be kept', error);
  }
  notifyPhotos();
}

const maker = createPictureMaker({
  load,
  save,
  has: (id) => photoRepository.find(id) !== undefined,
  listUsed: photoRepository.listUsed,
  make: makePhoto,
  isActive: () => AppState.currentState === 'active',
  wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
});

export const askForPictures = (pictures: readonly AskedPicture[]): void => maker.ask(pictures);

/** After something was saved or Dayflow was opened. */
export const startMakingPictures = (): void =>
  void maker.start().catch((error) => console.error('Making pictures failed', error));

/** Whether a picture that isn't there yet will come. */
export const usePictureState = (id: string | undefined) =>
  useSyncExternalStore(subscribeToPhotos, () => (id ? maker.stateOf(id) : undefined));

const wanted = createKeptSwitch('ai-pictures');
/** Whether the user wants pictures in the plans that an assistant writes. */
export const useWantsPictures = wanted.useIsOn;
export const setWantsPictures = wanted.set;
