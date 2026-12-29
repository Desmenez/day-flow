import Storage from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';

import type { ScheduleRow } from './schedule-rows';

/** An answer that was pasted, while the user checks it. */
export type PastedAnswer = {
  rows: ScheduleRow[];
  isCutOff: boolean;
  leftOut: number;
  /** The time zone of the answer, if it isn't the phone's. */
  otherZone?: string;
};

/**
 * What the user wrote for the assistant. Android can close Dayflow while they are in another
 * app, so it is kept on the phone. It isn't in the database, and so not in backups either.
 */
const REQUEST_KEY = 'ai-request';
const WRITE_DELAY_MS = 400;

let request: string | undefined;
let writing: ReturnType<typeof setTimeout> | undefined;
/** Only in memory: after a restart, the answer can be pasted again. */
let answer: PastedAnswer | undefined;

const subscribers = new Set<() => void>();
const notifyAll = () => subscribers.forEach((notify) => notify());
function subscribe(notify: () => void) {
  subscribers.add(notify);
  return () => void subscribers.delete(notify);
}

const getRequest = (): string => (request ??= Storage.getItemSync(REQUEST_KEY) ?? '');
export const useRequest = (): string => useSyncExternalStore(subscribe, getRequest);

export function setRequest(text: string): void {
  request = text;
  notifyAll();
  clearTimeout(writing);
  // Not at every letter.
  writing = setTimeout(() => {
    try {
      if (text) Storage.setItemSync(REQUEST_KEY, text);
      else Storage.removeItemSync(REQUEST_KEY);
    } catch (error) {
      console.warn('The request could not be kept', error);
    }
  }, WRITE_DELAY_MS);
}

export const getAnswer = (): PastedAnswer | undefined => answer;
export const useAnswer = (): PastedAnswer | undefined => useSyncExternalStore(subscribe, getAnswer);

export function setAnswer(next: PastedAnswer): void {
  answer = next;
  notifyAll();
}

export function changeRow(key: string, change: Partial<ScheduleRow>): void {
  if (!answer) return;
  const rows = answer.rows.map((row) => (row.key === key ? { ...row, ...change } : row));
  setAnswer({ ...answer, rows });
}

/** After the user has seen everything about a row, nothing in it is unclear any more. */
export const confirmRow = (key: string, change: Pick<ScheduleRow, 'content' | 'choice'>): void =>
  changeRow(key, { ...change, missing: undefined, notes: [], isChosen: true });
