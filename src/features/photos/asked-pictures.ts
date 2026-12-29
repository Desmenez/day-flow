import { PHOTO_ID_LENGTH, writeCover, writePhoto } from '@/features/markdown/photo-text';

/**
 * Pictures that an assistant asked for in its answer, such as `![a bowl of oats](picture)`. Here
 * each gets the ID that it will have, so the text doesn't change when the picture is there.
 */
export type AskedPicture = {
  id: string;
  /** What it shows, in a few words. Only these leave the phone. */
  words: string;
  size: 'cover' | 'task';
};

/** Each takes most of a minute to make. */
const MAX_PICTURES = 12;
const MAX_WORDS_LENGTH = 120;
/** A longer line is only text. Checking it against the patterns could take very long. */
const MAX_LINE_LENGTH = 500;

const PICTURE = String.raw`!\[([^\]\n]*)\]\(\s*<?picture>?\s*\)`;
const ALONE = new RegExp(String.raw`^\s*${PICTURE}\s*$`, 'i');
const IN_TASK = new RegExp(
  String.raw`^(\s*(?:[-*+]|\d{1,9}[.)])\s+\[[ x]\]\s+)(.*?)${PICTURE}[ \t]*`,
  'i',
);
const ANY = new RegExp(String.raw`${PICTURE}[ \t]*`, 'gi');

const cleanWords = (words: string) =>
  words
    .replace(/[^\p{L}\p{M}\p{N} ,'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_WORDS_LENGTH);

/** The same for the same words, so two plans with oats share one picture. Not for security. */
function idOf(text: string): string {
  const parts = [0x811c9dc5, 0x01000193].map((start) => {
    let hash = start;
    for (let index = 0; index < text.length; index += 1) {
      hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193);
      hash ^= hash >>> 15;
    }
    return (hash >>> 0).toString(16).padStart(PHOTO_ID_LENGTH / 2, '0');
  });
  return parts.join('');
}

/**
 * Gives every picture its place: the first one on a line of its own is the cover, and one in a
 * task stands at its start. Others are taken out, and so are all if `isWanted` is false.
 */
export function takeAskedPictures(
  markdown: string,
  isWanted = true,
): { markdown: string; pictures: AskedPicture[] } {
  const pictures = new Map<string, AskedPicture>();
  const ask = (written: string, size: AskedPicture['size']): string | undefined => {
    const words = cleanWords(written);
    if (!isWanted || !/\p{L}/u.test(words)) return undefined;
    const id = idOf(`${size} ${words.toLowerCase()}`);
    if (!pictures.has(id) && pictures.size === MAX_PICTURES) return undefined;
    pictures.set(id, { id, words, size });
    return id;
  };

  let cover: string | undefined;
  const lines = markdown.split('\n').flatMap((line) => {
    if (line.length > MAX_LINE_LENGTH || !/picture/i.test(line)) return [line];
    const alone = ALONE.exec(line);
    if (alone) {
      cover ??= ask(alone[1] ?? '', 'cover');
      return [];
    }
    const placed = line.replace(IN_TASK, (_all, box: string, before: string, words: string) => {
      const id = ask(words, 'task');
      return `${box}${id ? `${writePhoto(id)} ` : ''}${before}`;
    });
    return [placed.replace(ANY, '')];
  });
  const text = lines.join('\n');
  return { markdown: cover ? writeCover(text, cover) : text, pictures: [...pictures.values()] };
}

/** Each takes a few words to a free service that makes pictures. See decision 78. */
export function pictureAddress({ words, size }: AskedPicture): string {
  const [width, height] = size === 'cover' ? [1024, 768] : [512, 512];
  const wanted = encodeURIComponent(`${words}, realistic photo, plain light background`);
  // Private keeps it out of the service's public list.
  return `https://image.pollinations.ai/prompt/${wanted}?width=${width}&height=${height}&private=true&safe=true`;
}
