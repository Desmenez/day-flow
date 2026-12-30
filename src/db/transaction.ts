import type { Database, Transaction } from './types';

type Synchronous<T> = T extends PromiseLike<unknown> ? never : T;

/**
 * Runs related writes so that they all succeed or all roll back.
 *
 * Drizzle's Expo driver commits as soon as the callback returns, so an async
 * callback would commit before its writes finished. Use only synchronous
 * queries (`.run()`, `.get()`, `.all()`) inside. Both the type and the runtime
 * check reject async callbacks.
 */
export function runInTransaction<T>(
  /** Within another transaction, all of it is still undone together. */
  db: Database | Transaction,
  work: (tx: Transaction) => Synchronous<T>,
): T {
  return db.transaction((tx) => {
    const result: unknown = work(tx);
    if (result instanceof Promise) {
      result.catch(() => undefined);
      throw new Error('Transaction callbacks must be synchronous');
    }
    return result as T;
  });
}
