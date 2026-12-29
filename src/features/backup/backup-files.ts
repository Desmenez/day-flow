import { dateOf, type WallTime } from '@/utils/wall-time';

/** Each has the last copy of its day. */
const DAYS_KEPT = 7;
/** Before those days, the last copy of each of this many months. */
const MONTHS_KEPT = 3;

export type CopyKind = 'automatic' | 'byHand';
export type CopyName = { name: string; kind: CopyKind; savedAt: WallTime };

const two = (value: number) => String(value).padStart(2, '0');

/** "Dayflow Test" as "dayflow-test", so that two apps can use one folder. */
const prefixFor = (appName: string) => appName.toLowerCase().replace(/ +/g, '-');

/** For example "dayflow-auto-2026-12-29-180512.db". */
export function automaticName(appName: string, now: Date): string {
  const date = [now.getFullYear(), two(now.getMonth() + 1), two(now.getDate())].join('-');
  const time = [now.getHours(), now.getMinutes(), now.getSeconds()].map(two).join('');
  return `${prefixFor(appName)}-auto-${date}-${time}.db`;
}

/** For example "dayflow-2026-12-29-1805.db". `moment` is from `fileMoment`. */
export const byHandName = (appName: string, moment: string): string =>
  `${prefixFor(appName)}-${moment}.db`;

/** What a file's name says about it. Nothing if this app didn't give it that name. */
export function readCopyName(appName: string, name: string): CopyName | undefined {
  const start = `${prefixFor(appName)}-`;
  if (!name.startsWith(start)) return undefined;
  const match = /^(auto-)?(\d{4}-\d{2}-\d{2})-(\d{2})(\d{2})(\d{2})?\.db$/.exec(
    name.slice(start.length),
  );
  if (!match) return undefined;
  const [, auto, date, hour, minute, second] = match;
  // Only automatic ones have seconds. Anything else was renamed, so it isn't ours to delete.
  if (Boolean(auto) !== Boolean(second)) return undefined;
  return { name, kind: auto ? 'automatic' : 'byHand', savedAt: `${date}T${hour}:${minute}` };
}

/** Newest first. */
export const newestFirst = (a: { name: string; savedAt: WallTime }, b: typeof a): number =>
  b.savedAt.localeCompare(a.savedAt) || b.name.localeCompare(a.name);

/** The automatic copies that are no longer needed. Never one in `always`, or saved by hand. */
export function copiesToDelete(
  appName: string,
  names: readonly string[],
  always: readonly string[],
): string[] {
  const automatic = names
    .flatMap((name) => readCopyName(appName, name) ?? [])
    .filter(({ kind }) => kind === 'automatic')
    .sort(newestFirst);

  const keep = new Set(always);
  const days = new Set<string>();
  const months = new Set<string>();
  for (const { name, savedAt } of automatic) {
    const day = dateOf(savedAt);
    const month = day.slice(0, 7);
    if (days.has(day)) continue;
    if (days.size < DAYS_KEPT) {
      days.add(day);
      keep.add(name);
    } else if (!months.has(month) && months.size < MONTHS_KEPT) {
      months.add(month);
      keep.add(name);
    }
  }
  return automatic.map(({ name }) => name).filter((name) => !keep.has(name));
}

/**
 * The path of a folder on the phone, such as "Documents/Dayflow". Nothing for a folder
 * of another app, whose address says nothing to people.
 */
export function folderPath(uri: string): string | undefined {
  const match = /^content:\/\/com\.android\.externalstorage\.documents\/tree\/([^/]+)/.exec(uri);
  if (!match?.[1]) return undefined;
  try {
    return decodeURIComponent(match[1]).split(':').slice(1).join(':') || undefined;
  } catch {
    return undefined;
  }
}
