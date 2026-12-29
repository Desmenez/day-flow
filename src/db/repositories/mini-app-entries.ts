import { and, desc, eq, gte, lte, notExists, sql } from 'drizzle-orm';

import { activities, miniAppEntries, recurrenceSeries } from '../schema';
import { runInTransaction } from '../transaction';
import type { Database, Transaction } from '../types';
import { readOccurrenceId } from './occurrences';
import { findPart } from './series';

const { ownerId, date, miniApp } = miniAppEntries;

const placeOf = (activityId: string) => {
  const key = readOccurrenceId(activityId);
  return key ? { ownerId: key.seriesId, date: key.date } : { ownerId: activityId, date: '' };
};

export function createMiniAppEntryRepository(
  db: Database,
  { now = () => new Date() }: { now?: () => Date } = {},
) {
  return {
    /** A date of a repeat without its own entries has those of the last date before it. */
    find(
      activityId: string,
      miniAppId: string,
    ): { data: string; isInherited: boolean } | undefined {
      const place = placeOf(activityId);
      const found = db
        .select({ data: miniAppEntries.data, date })
        .from(miniAppEntries)
        .where(and(eq(ownerId, place.ownerId), eq(miniApp, miniAppId), lte(date, place.date)))
        .orderBy(desc(date))
        .limit(1)
        .get();
      return found && { data: found.data, isInherited: found.date !== place.date };
    },

    /**
     * Also for a finished activity, because the last tick can finish it before the user is done.
     * Does nothing if the activity was deleted a moment ago.
     */
    save(activityId: string, miniAppId: string, data: string): void {
      const place = placeOf(activityId);
      runInTransaction(db, (tx) => {
        const row = tx
          .select({ id: activities.id })
          .from(activities)
          .where(eq(activities.id, activityId))
          .get();
        if (!row && !(place.date && findPart(tx, place.ownerId, place.date))) return;
        const updatedAt = now();
        tx.insert(miniAppEntries)
          .values({ ...place, miniApp: miniAppId, data, updatedAt })
          .onConflictDoUpdate({ target: [ownerId, date, miniApp], set: { data, updatedAt } })
          .run();
      });
    },
  };
}

/** For an activity that now has another ID, because it was made to repeat. */
export function moveEntries(tx: Transaction, fromId: string, toId: string): void {
  const from = placeOf(fromId);
  tx.update(miniAppEntries)
    .set(placeOf(toId))
    .where(and(eq(ownerId, from.ownerId), eq(date, from.date)))
    .run();
}

/** For one activity or date that the user deletes. */
export function deleteEntries(tx: Transaction, activityId: string): void {
  const place = placeOf(activityId);
  tx.delete(miniAppEntries)
    .where(and(eq(ownerId, place.ownerId), eq(date, place.date)))
    .run();
  deleteLeftEntries(tx, place.ownerId);
}

/** For a repeat that now ends before `from`. Dates that were started or finished keep theirs. */
export function endEntries(tx: Transaction, seriesId: string, from: string): void {
  const own = tx
    .select({ id: activities.id })
    .from(activities)
    .where(eq(activities.id, sql`${ownerId} || '@' || ${date}`));
  tx.delete(miniAppEntries)
    .where(and(eq(ownerId, seriesId), gte(date, from), notExists(own)))
    .run();
  deleteLeftEntries(tx, seriesId);
}

/** Deletes what is left once nothing of an activity or repeat exists any more. */
function deleteLeftEntries(tx: Transaction, owner: string): void {
  const activity = tx
    .select({ id: activities.id })
    .from(activities)
    .where(sql`${activities.id} = ${owner} OR ${activities.id} LIKE ${`${owner}@%`}`)
    .limit(1)
    .get();
  const series = tx
    .select({ id: recurrenceSeries.id })
    .from(recurrenceSeries)
    .where(eq(recurrenceSeries.id, owner))
    .get();
  if (!activity && !series) tx.delete(miniAppEntries).where(eq(ownerId, owner)).run();
}

export type MiniAppEntryRepository = ReturnType<typeof createMiniAppEntryRepository>;
