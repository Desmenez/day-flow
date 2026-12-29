import { CryptoDigestAlgorithm, digest } from 'expo-crypto';
import { Directory, File } from 'expo-file-system';
import Storage from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';

import { pickFolder, writeToFolder } from '@/features/files/file-transfer';
import { toWallTime, type WallTime } from '@/utils/wall-time';

import { newestFirst, readCopyName, type CopyKind } from './backup-files';
import { createBackup, type BackupFolder } from './backup-runner';
import { readState, type BackupState } from './backup-state';
import { APP_NAME, listBeforeRestore, hasData, readData } from './saved-copy';

const STATE_KEY = 'backup';
/** Where Android's folder screen opens the first time. */
const DOCUMENTS = 'content://com.android.externalstorage.documents/document/primary%3ADocuments';

let state: BackupState | undefined;
const subscribers = new Set<() => void>();

const getState = (): BackupState => (state ??= readState(Storage.getItemSync(STATE_KEY)));

export function changeBackupState(change: Partial<BackupState>): void {
  const next = { ...getState(), ...change };
  Storage.setItemSync(STATE_KEY, JSON.stringify(next));
  state = next;
  subscribers.forEach((notify) => notify());
}

export function useBackupState(): BackupState {
  return useSyncExternalStore((notify) => {
    subscribers.add(notify);
    return () => subscribers.delete(notify);
  }, getState);
}

const listFiles = (address: string): File[] =>
  new Directory(address).list().filter((entry) => entry instanceof File);

function openFolder(address: string): BackupFolder {
  const folder = new Directory(address);
  return {
    exists: () => folder.exists,
    listNames: () => listFiles(address).map(({ name }) => name),
    write: (name, bytes) => writeToFolder(folder, name, bytes).name,
    delete: (name) =>
      listFiles(address)
        .find((file) => file.name === name)
        ?.delete(),
  };
}

async function fingerprint(bytes: Uint8Array): Promise<string> {
  const result = await digest(CryptoDigestAlgorithm.SHA256, new Uint8Array(bytes));
  return [...new Uint8Array(result)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Saves a copy to the chosen folder if something changed. */
export const backUp = createBackup({
  appName: APP_NAME,
  readState: getState,
  changeState: changeBackupState,
  openFolder,
  hasData,
  readData,
  fingerprint,
});

/** For a listener outside the screens. */
export const hasBackupProblem = (): boolean => getState().problem !== undefined;

/** The month until the reminder to send a copy starts now. */
export const countSendFromNow = (): void => changeBackupState({ sendCountedFrom: Date.now() });

export function startCountingIfNew(): void {
  if (getState().sendCountedFrom === undefined) countSendFromNow();
}

export type SavedCopy = {
  id: string;
  name: string;
  kind: CopyKind | 'beforeRestore';
  savedAt: WallTime;
  read: () => Promise<Uint8Array>;
};

/** The copies this app can recognise in a folder, newest first. */
function listCopies(address: string): SavedCopy[] {
  return listFiles(address)
    .flatMap((file) => {
      const copy = readCopyName(APP_NAME, file.name);
      return copy ? [{ ...copy, id: file.uri, read: () => file.bytes() }] : [];
    })
    .sort(newestFirst);
}

/** Those in the chosen folder, and what was in the app before the last restores. */
export function listAllCopies(timeZone: string): { copies: SavedCopy[]; isFolderLost: boolean } {
  const { folder } = getState();
  const before = listBeforeRestore().map(({ file, savedAt }): SavedCopy => ({
    id: file.uri,
    name: file.name,
    kind: 'beforeRestore',
    savedAt: toWallTime(savedAt, timeZone),
    read: () => file.bytes(),
  }));
  try {
    if (!folder) return { copies: before, isFolderLost: false };
    if (!new Directory(folder).exists) return { copies: before, isFolderLost: true };
    const copies = [...before, ...listCopies(folder)];
    return {
      copies: copies.sort((a, b) => b.savedAt.localeCompare(a.savedAt)),
      isFolderLost: false,
    };
  } catch (error) {
    console.error('The backup folder could not be read', error);
    return { copies: before, isFolderLost: true };
  }
}

/** Whether files can be saved, found by name and deleted there. Some cloud apps can't do this. */
function isUsable(folder: Directory): boolean {
  const name = `dayflow-check-${Date.now()}.db`;
  try {
    const file = writeToFolder(folder, name, new Uint8Array([1]));
    const isFound = listFiles(folder.uri).some((entry) => entry.name === name);
    file.delete();
    return isFound;
  } catch (error) {
    console.error('The folder could not be used', error);
    return false;
  }
}

export type ChosenFolder = { address: string; isUsable: boolean; copies: SavedCopy[] };

/** Lets the user choose a folder and looks at it. Changes no settings. Nothing if cancelled. */
export async function chooseFolder(): Promise<ChosenFolder | undefined> {
  const folder = await pickFolder(getState().folder ?? DOCUMENTS);
  if (!folder) return undefined;
  if (!isUsable(folder)) return { address: folder.uri, isUsable: false, copies: [] };
  return { address: folder.uri, isUsable: true, copies: listCopies(folder.uri) };
}

/** Uses this folder from now on. Copies in the earlier one stay there. */
export function setFolder(address: string | undefined, foundName?: string): void {
  changeBackupState({
    folder: address,
    foundName,
    lastAt: undefined,
    lastName: undefined,
    lastFingerprint: undefined,
    writing: undefined,
    problem: undefined,
    waitingSince: undefined,
  });
}

export const isCurrentFolder = (address: string): boolean => getState().folder === address;
