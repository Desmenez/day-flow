import { File } from 'expo-file-system';
import {
  clearSharedPayloads,
  getResolvedSharedPayloadsAsync,
  getSharedPayloads,
  type SharePayload,
} from 'expo-sharing';

import { toSource } from './file-transfer';
import type { Source } from './read-sources';

/** The address `expo-sharing` opens when another app sends something. */
const SHARE_HOST = '://expo-sharing';
export const isShareLink = (url: string) => url.includes(SHARE_HOST);

/** A share that arrived and hasn't been read. It can come before any screen is ready. */
let isWaiting = false;
let isReading = false;
let lastReadAt = 0;
const SAME_SHARE_MS = 2000;
const listeners = new Set<() => void>();

export function announceShare(): void {
  isWaiting = true;
  listeners.forEach((listener) => listener());
}

export function onShare(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Shared text, and not a text file, which Android also calls text. Its value is an address. */
const isPlainText = ({ mimeType, value }: SharePayload) =>
  mimeType === 'text/plain' && !/^(content|file):/i.test(value);

async function toSources(payloads: SharePayload[]): Promise<Source[]> {
  // Text isn't resolved: for a link, that would open it on the internet.
  if (payloads.every(isPlainText)) return payloads.map(({ value }) => ({ text: value }));
  return (await getResolvedSharedPayloadsAsync()).flatMap(({ contentUri, originalName }) =>
    contentUri ? toSource(new File(contentUri), originalName ?? undefined) : [],
  );
}

/**
 * Takes what another app sent, or nothing if there is nothing new. An empty list means that
 * something came but can't be read. `onSources` has to read the files before it returns.
 */
export async function takeShare(onSources: (sources: Source[]) => void): Promise<void> {
  if (isReading) return;
  const isAnnounced = isWaiting;
  isWaiting = false;
  const payloads = getSharedPayloads();
  if (payloads.length === 0) {
    // One that was just read can still be announced afterwards.
    if (isAnnounced && Date.now() - lastReadAt > SAME_SHARE_MS) onSources([]);
    return;
  }

  isReading = true;
  const key = JSON.stringify(payloads);
  let isReplaced = false;
  try {
    onSources(await toSources(payloads));
  } finally {
    isReading = false;
    isWaiting = false;
    lastReadAt = Date.now();
    isReplaced = JSON.stringify(getSharedPayloads()) !== key;
    // This also deletes the copies of the files.
    if (!isReplaced) clearSharedPayloads();
  }
  // Another one came while this one was being read.
  if (isReplaced) await takeShare(onSources);
}
