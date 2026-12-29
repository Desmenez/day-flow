/**
 * What the user did in a mini app: what its code kept with `localStorage`, or else the fields that
 * the user changed. Written by the page in `mini-app-page.ts`. No React or phone code here.
 */
export type Entries = { storage: Record<string, string> } | { fields: Record<string, string> };

/** Enough for years of a daily weight. The page refuses more. */
export const MAX_ENTRIES_LENGTH = 50_000;
/** A field is named by its type, its name in the code, and its place among those. */
const TICK = 'checkbox|';

const isTexts = (value: unknown): value is Record<string, string> =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.values(value).every((text) => typeof text === 'string');

/** The code of a mini app and a copy could both hold anything, so only this form is taken. */
export function readEntries(value: unknown): Entries | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  if ('storage' in value && isTexts(value.storage)) return { storage: value.storage };
  if ('fields' in value && isTexts(value.fields)) return { fields: value.fields };
  return undefined;
}

export function parseEntries(data: string): Entries | undefined {
  try {
    return readEntries(JSON.parse(data));
  } catch {
    return undefined;
  }
}

/** For a new date of a repeat: amounts stay as they were, but nothing is ticked yet. */
export function withoutTicks(entries: Entries): Entries {
  if ('storage' in entries) return entries;
  const fields = Object.entries(entries.fields).filter(([name]) => !name.startsWith(TICK));
  return { fields: Object.fromEntries(fields) };
}

/**
 * Finds the entries of a mini app again, also when a plan has several or is written differently.
 * Must never change, or saved entries wouldn't be found. (This is cyrb53, a 53-bit hash.)
 */
export function miniAppId(code: string): string {
  let [a, b] = [0xdeadbeef, 0x41c6ce57];
  for (let index = 0; index < code.length; index++) {
    const unit = code.charCodeAt(index);
    a = Math.imul(a ^ unit, 2654435761);
    b = Math.imul(b ^ unit, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
