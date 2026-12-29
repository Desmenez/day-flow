import { strToU8, unzipSync, zipSync, type UnzipFileInfo } from 'fflate';

/** One text. A long recipe is about 10 KB. */
export const MAX_TEXT_BYTES = 1024 * 1024;
export const MAX_ZIP_BYTES = 20 * 1024 * 1024;
export const MAX_ZIP_FILES = 500;

export type ZipProblem = 'damaged' | 'tooBig' | 'tooMany';
export type ZipContents = {
  files: { name: string; bytes: Uint8Array }[];
  /** Texts that are too big. */
  tooBig: string[];
  /** Pictures and anything else that isn't a text. */
  others: number;
};

const isText = (name: string) => /\.(md|markdown|txt)$/i.test(name);
/** Folders, and files that computers add by themselves. */
const isHidden = (name: string) => name.endsWith('/') || /(^|\/)(\.|__MACOSX\/)/.test(name);
const lastPart = (name: string) => name.split('/').at(-1) ?? name;

export const isZip = (bytes: Uint8Array) =>
  bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 3 || bytes[2] === 5);

/** Reads the texts in a ZIP. Checks the sizes before unpacking anything. */
export function readZip(bytes: Uint8Array): ZipContents | { problem: ZipProblem } {
  if (bytes.length > MAX_ZIP_BYTES) return { problem: 'tooBig' };
  try {
    const entries: UnzipFileInfo[] = [];
    unzipSync(bytes, {
      filter: (entry) => {
        entries.push(entry);
        return false;
      },
    });
    const visible = entries.filter(({ name }) => !isHidden(name));
    const texts = visible.filter(({ name }) => isText(name));
    const fitting = texts.filter(({ originalSize }) => originalSize <= MAX_TEXT_BYTES);
    if (fitting.length > MAX_ZIP_FILES) return { problem: 'tooMany' };
    const total = fitting.reduce((sum, { originalSize }) => sum + originalSize, 0);
    if (total > MAX_ZIP_BYTES) return { problem: 'tooBig' };

    const wanted = new Set(fitting.map(({ name }) => name));
    const unpacked = unzipSync(bytes, { filter: ({ name }) => wanted.has(name) });
    return {
      files: Object.entries(unpacked).map(([name, data]) => ({
        name: lastPart(name),
        bytes: data,
      })),
      tooBig: texts.filter((entry) => !fitting.includes(entry)).map(({ name }) => lastPart(name)),
      others: visible.length - texts.length,
    };
  } catch (error) {
    console.warn('A ZIP could not be read', error);
    return { problem: 'damaged' };
  }
}

export function writeZip(files: { name: string; text: string }[]): Uint8Array {
  return zipSync(Object.fromEntries(files.map(({ name, text }) => [name, strToU8(text)])));
}
