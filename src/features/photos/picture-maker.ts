import type { AskedPicture } from './asked-pictures';

export type WaitingPicture = AskedPicture & { askedAt: number; tries: number };

/** `later` is in how many seconds the service allows the next one. */
export type MakeResult = 'made' | 'failed' | 'offline' | { later: number };

type Dependencies = {
  load: () => WaitingPicture[];
  save: (waiting: WaitingPicture[]) => void;
  /** Pictures that Dayflow has already. */
  has: (id: string) => boolean;
  /** Pictures in saved plans. Nothing is made for an answer that the user didn't save. */
  listUsed: () => ReadonlySet<string>;
  /** Asks for it and saves it. */
  make: (picture: AskedPicture) => Promise<MakeResult>;
  /** Only while the user sees Dayflow. */
  isActive: () => boolean;
  wait: (ms: number) => Promise<void>;
  now?: () => number;
};

const MAX_TRIES = 3;
/** The free service makes one picture in this time. */
const BETWEEN_MS = 45_000;
const AFTER_FAILURE_MS = 5_000;
const LONGEST_WAIT_MS = 5 * 60_000;
/** One that no saved plan has can be in an answer that the user is still checking. */
const KEPT_UNUSED_MS = 24 * 60 * 60_000;

/** Makes the pictures of saved plans, one after the other. */
export function createPictureMaker(dependencies: Dependencies) {
  const { load, save, has, listUsed, make, isActive, wait, now = Date.now } = dependencies;
  let waiting: WaitingPicture[] | undefined;
  let isRunning = false;
  const list = () => (waiting ??= load());
  const change = (next: WaitingPicture[]) => {
    waiting = next;
    save(next);
  };

  /** The next picture to make. Forgets those that nothing needs any more. */
  function findNext(): WaitingPicture | undefined {
    if (list().length === 0) return undefined;
    const used = listUsed();
    const kept = list().filter(
      ({ id, askedAt }) => !has(id) && (used.has(id) || now() - askedAt < KEPT_UNUSED_MS),
    );
    if (kept.length !== list().length) change(kept);
    return kept.find(({ id, tries }) => tries < MAX_TRIES && used.has(id));
  }

  async function run() {
    for (let next = findNext(); next && isActive(); next = findNext()) {
      const { id } = next;
      const result = await make(next);
      // Tried again when the user comes back to Dayflow.
      if (result === 'offline') return;
      if (result === 'made') change(list().filter((picture) => picture.id !== id));
      if (result === 'failed') {
        change(
          list().map((picture) =>
            picture.id === id ? { ...picture, tries: picture.tries + 1 } : picture,
          ),
        );
      }
      if (!findNext()) return;
      const pause =
        typeof result === 'object'
          ? Math.min(result.later * 1000 + 1000, LONGEST_WAIT_MS)
          : result === 'made'
            ? BETWEEN_MS
            : AFTER_FAILURE_MS;
      await wait(pause);
    }
  }

  return {
    /** Remembers what an answer asks for. They are made once a saved plan has them. */
    ask(pictures: readonly AskedPicture[]): void {
      const asked = new Map(list().map((picture) => [picture.id, picture]));
      for (const picture of pictures) {
        if (!has(picture.id)) asked.set(picture.id, { ...picture, askedAt: now(), tries: 0 });
      }
      change([...asked.values()]);
    },

    /** Goes on with what is waiting. Does nothing if it is doing that already. */
    async start(): Promise<void> {
      if (isRunning) return;
      isRunning = true;
      try {
        await run();
      } finally {
        isRunning = false;
      }
    },

    stateOf(id: string): 'waiting' | 'failed' | undefined {
      const picture = list().find((candidate) => candidate.id === id);
      return picture && (picture.tries < MAX_TRIES ? 'waiting' : 'failed');
    },
  };
}
