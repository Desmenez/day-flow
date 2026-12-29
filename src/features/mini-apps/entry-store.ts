import { createContext } from 'react';

import { db } from '@/db/client';
import { createMiniAppEntryRepository } from '@/db/repositories/mini-app-entries';

import { miniAppId, parseEntries, withoutTicks, type Entries } from './entries';

const repository = createMiniAppEntryRepository(db);

/**
 * The ID of the saved activity whose plan is shown. Without it, such as for a template or a plan
 * that isn't saved yet, a mini app keeps its entries only while it is on the screen.
 */
export const EntriesOwnerContext = createContext<string | undefined>(undefined);

export function findEntries(activityId: string, code: string): Entries | undefined {
  const found = repository.find(activityId, miniAppId(code));
  const entries = found && parseEntries(found.data);
  return entries && (found.isInherited ? withoutTicks(entries) : entries);
}

/** Returns whether it worked. */
export function saveEntries(activityId: string, code: string, entries: Entries): boolean {
  try {
    repository.save(activityId, miniAppId(code), JSON.stringify(entries));
    return true;
  } catch (error) {
    console.error('The entries of a mini app could not be saved', error);
    return false;
  }
}
