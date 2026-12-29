const DAY_MS = 24 * 60 * 60 * 1000;
const WARN_AFTER_MS = 3 * DAY_MS;
const SEND_EVERY_MS = 30 * DAY_MS;

export type BackupProblem = 'folder' | 'failed';

/** About this phone, so it isn't in the database: a copy used on another phone would bring it along. */
export type BackupState = {
  /** The address of the folder. Backup is off without one. */
  folder?: string;
  /** What was saved last, and when. Moments are UTC milliseconds. */
  lastAt?: number;
  lastName?: string;
  lastFingerprint?: string;
  /**
   * The newest copy that was in the folder when it was chosen. It may be from another phone, so
   * it is never deleted.
   */
  foundName?: string;
  /** A file that is being written. Still here on the next run if the app was closed meanwhile. */
  writing?: string;
  problem?: BackupProblem;
  /** Since when something hasn't been backed up because of a problem. */
  waitingSince?: number;
  /** Whether to remind the user once a month to send a copy off this phone. */
  remindsToSend: boolean;
  /** The month is counted from here. */
  sendCountedFrom?: number;
};

const isText = (value: unknown) => typeof value === 'string';
const isMoment = (value: unknown) => typeof value === 'number' && Number.isFinite(value);

/** Reads what was saved. Anything unknown or damaged is left out. */
export function readState(saved: string | null): BackupState {
  let value: unknown;
  try {
    value = JSON.parse(saved ?? '{}');
  } catch {
    value = {};
  }
  const from = (value && typeof value === 'object' ? value : {}) as Partial<BackupState>;
  return {
    folder: isText(from.folder) ? from.folder : undefined,
    lastAt: isMoment(from.lastAt) ? from.lastAt : undefined,
    lastName: isText(from.lastName) ? from.lastName : undefined,
    lastFingerprint: isText(from.lastFingerprint) ? from.lastFingerprint : undefined,
    foundName: isText(from.foundName) ? from.foundName : undefined,
    writing: isText(from.writing) ? from.writing : undefined,
    problem: from.problem === 'folder' || from.problem === 'failed' ? from.problem : undefined,
    waitingSince: isMoment(from.waitingSince) ? from.waitingSince : undefined,
    remindsToSend: from.remindsToSend !== false,
    sendCountedFrom: isMoment(from.sendCountedFrom) ? from.sendCountedFrom : undefined,
  };
}

/** What Today should say about backups, if anything. */
export function noticeFor(
  { folder, problem, waitingSince, remindsToSend, sendCountedFrom }: BackupState,
  now: Date,
): BackupProblem | 'send' | undefined {
  const isOver = (since: number | undefined, length: number) =>
    since !== undefined && now.getTime() - since >= length;
  if (folder && problem && isOver(waitingSince, WARN_AFTER_MS)) return problem;
  if (remindsToSend && isOver(sendCountedFrom, SEND_EVERY_MS)) return 'send';
  return undefined;
}
