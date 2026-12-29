import { getDocumentAsync } from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

import type { Source } from './read-sources';

export type OutgoingFile = { name: string; bytes: Uint8Array; mimeType: string };

const isCancelled = (error: unknown) =>
  error instanceof Error && 'code' in error && error.code === 'ERR_PICKER_CANCELLED';

/** Opens Android's Share Sheet with a file. */
export async function shareFile({ name, bytes, mimeType }: OutgoingFile): Promise<void> {
  const folder = new Directory(Paths.cache, 'shared');
  // Only the last one is kept, because the other app may still be reading it.
  if (folder.exists) folder.delete();
  folder.create();
  const file = new File(folder, name);
  file.create();
  file.write(bytes);
  await shareAsync(file.uri, { mimeType, dialogTitle: name });
}

/** Opens Android's screen for choosing a folder. Nothing if cancelled. */
export async function pickFolder(startAt?: string): Promise<Directory | undefined> {
  try {
    return await Directory.pickDirectoryAsync(startAt);
  } catch (error) {
    if (isCancelled(error)) return undefined;
    throw error;
  }
}

/** Saves a file to a folder and checks it. Returns the file, whose name can be different. */
export function writeToFolder(folder: Directory, name: string, bytes: Uint8Array): File {
  // With a more exact type, Android can change the name.
  const file = folder.createFile(name, 'application/octet-stream');
  try {
    file.write(bytes);
    // Read back, because a file that can't be used is worse than an error now.
    const saved = file.bytesSync();
    if (saved.length !== bytes.length || saved.some((byte, i) => byte !== bytes[i])) {
      throw new Error('The saved file is different from the data');
    }
  } catch (error) {
    file.delete();
    throw error;
  }
  return file;
}

/** Saves a file to a folder the user chooses. Returns its name, or nothing if cancelled. */
export async function saveToFolder(name: string, bytes: Uint8Array): Promise<string | undefined> {
  const folder = await pickFolder();
  return folder && writeToFolder(folder, name, bytes).name;
}

export const toSource = (file: File, name = file.name): Source => ({
  name,
  size: file.size ?? 0,
  read: () => file.bytesSync(),
});

async function pickFiles(multiple: boolean) {
  // Any type, because Android often doesn't know what a ".md" file is. The picker of
  // expo-file-system doesn't give the names of files from Downloads or Drive, and it reports
  // every error as cancelled.
  const picked = await getDocumentAsync({ multiple, copyToCacheDirectory: false });
  return picked.canceled
    ? undefined
    : picked.assets.map(({ uri, name }) => ({ file: new File(uri), name }));
}

/** Lets the user choose files. Nothing if cancelled. */
export const pickSources = async (): Promise<Source[] | undefined> =>
  (await pickFiles(true))?.map(({ file, name }) => toSource(file, name));

/** Lets the user choose one file. Nothing if cancelled. */
export const pickFile = async (): Promise<File | undefined> => (await pickFiles(false))?.[0]?.file;
