import { and, eq, inArray, lt, sql } from 'drizzle-orm';

import { activities, activityTemplates, photos, recurrenceParts } from '../schema';
import { runInTransaction } from '../transaction';
import type { Database, Transaction } from '../types';

export type NewPhoto = Pick<typeof photos.$inferSelect, 'id' | 'data' | 'width' | 'height'>;
export type PhotoDetails = { width: number; height: number; size: number };

type Dependencies = {
  /** The pictures a text refers to. */
  readPhotoIds: (markdown: string) => string[];
  now?: () => Date;
};

/** One that was just chosen can be in a plan that isn't saved yet. */
const KEPT_UNUSED_MS = 24 * 60 * 60_000;

export function createPhotoRepository(
  db: Database,
  { readPhotoIds, now = () => new Date() }: Dependencies,
) {
  /** Every picture that a template, an activity or a repeat refers to. */
  function listUsed(tx: Transaction): Set<string> {
    const used = new Set<string>();
    for (const table of [activities, activityTemplates, recurrenceParts]) {
      // Days of a repeat have the same text, so each text is read once.
      const texts = tx
        .selectDistinct({ markdown: table.markdown })
        .from(table)
        .where(sql`instr(${table.markdown}, 'photo:') > 0`)
        .all();
      for (const { markdown } of texts) readPhotoIds(markdown).forEach((id) => used.add(id));
    }
    return used;
  }

  return {
    listUsed: (): ReadonlySet<string> => runInTransaction(db, listUsed),

    /** Saves a picture. One that is there already is only marked as chosen again. */
    add(photo: NewPhoto): void {
      const addedAt = now();
      db.insert(photos)
        .values({ ...photo, addedAt })
        .onConflictDoUpdate({ target: photos.id, set: { addedAt } })
        .run();
    },

    /** Without the picture itself. */
    find(id: string): PhotoDetails | undefined {
      const { width, height, data } = photos;
      return db
        .select({ width, height, size: sql<number>`length(${data})` })
        .from(photos)
        .where(eq(photos.id, id))
        .get();
    },

    readData(id: string): Uint8Array | undefined {
      return db.select({ data: photos.data }).from(photos).where(eq(photos.id, id)).get()?.data;
    },

    /** Deletes pictures that nothing refers to any more, and returns their IDs. */
    removeUnused(): string[] {
      return runInTransaction(db, (tx) => {
        const before = new Date(now().getTime() - KEPT_UNUSED_MS);
        const old = tx
          .select({ id: photos.id })
          .from(photos)
          .where(lt(photos.addedAt, before))
          .all();
        if (old.length === 0) return [];
        const used = listUsed(tx);
        const unused = old.map(({ id }) => id).filter((id) => !used.has(id));
        if (unused.length === 0) return [];
        tx.delete(photos)
          .where(and(inArray(photos.id, unused), lt(photos.addedAt, before)))
          .run();
        return unused;
      });
    },
  };
}

export type PhotoRepository = ReturnType<typeof createPhotoRepository>;
