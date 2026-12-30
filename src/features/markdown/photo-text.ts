import type { Nodes, PhrasingContent } from 'mdast';

import { listTasks } from './list-tasks';
import { parseMarkdown } from './parse-markdown';
import { FULL_WIDTH, readPhotoLook } from './photo-look';

/**
 * Where the user's pictures are in a text. One is written as an ordinary image, such as
 * `![](photo:0123456789abcdef)`, so it stays with the text when that is copied. The first line of
 * a text can be its cover, and one at the start of a task stands in place of its emoji.
 */

export const PHOTO_ID_LENGTH = 16;
const PHOTO_ADDRESS = /^photo:([0-9a-f]{16})$/;
const ANY_PHOTO = /photo:([0-9a-f]{16})/g;
const TASK_PHOTO = /^!\[[^\]\n]*\]\(photo:[0-9a-f]{16}\)[ \t]*/;

export const writePhoto = (id: string) => `![](photo:${id})`;

export const photoIdOf = (url: string): string | undefined => PHOTO_ADDRESS.exec(url)?.[1];

/** Every picture a text refers to. */
export const listPhotoIds = (markdown: string): string[] =>
  [...markdown.matchAll(ANY_PHOTO)].flatMap(([, id]) => id ?? []);

function coverOf(node: Nodes | undefined): string | undefined {
  if (node?.type !== 'paragraph') return undefined;
  const [only, ...others] = node.children;
  if (only?.type !== 'image' || others.length > 0) return undefined;
  // A smaller one stands between the words, also at the top.
  const { width } = readPhotoLook(only.title) ?? { width: FULL_WIDTH };
  return width === FULL_WIDTH ? photoIdOf(only.url) : undefined;
}

export type CoverAndText = { cover?: string; text: string };

/** Takes the cover out of a text. */
export function splitCover(markdown: string): CoverAndText {
  // Most texts have none, and don't need to be parsed for it.
  if (!markdown.includes('photo:')) return { text: markdown };
  const first = parseMarkdown(markdown).children.find(({ type }) => type !== 'yaml');
  const cover = coverOf(first);
  const [start, end] = [first?.position?.start.offset, first?.position?.end.offset];
  if (!cover || start === undefined || end === undefined) return { text: markdown };
  const after = markdown.slice(end).replace(/^[ \t]*\r?\n(?:[ \t]*\r?\n)?/, '');
  return { cover, text: markdown.slice(0, start) + after };
}

/** Gives a text this cover, or none, instead of the one it has. Changes nothing else in it. */
export function writeCover(markdown: string, cover: string | undefined): string {
  const { text } = splitCover(markdown);
  return cover ? addCover(text, cover) : text;
}

/** Puts a cover above a text without one. A photo at its top stays, below the cover. */
export function addCover(text: string, cover: string): string {
  const [first] = parseMarkdown(text).children;
  const detailsEnd = first?.type === 'yaml' ? first.position?.end.offset : undefined;
  if (detailsEnd !== undefined) {
    return `${text.slice(0, detailsEnd)}\n${writePhoto(cover)}\n${text.slice(detailsEnd)}`;
  }
  return text ? `${writePhoto(cover)}\n\n${text}` : writePhoto(cover);
}

/** Gives a task this picture, or none. `position` is its place in the document. */
export function writeTaskPhoto(
  markdown: string,
  position: number,
  photo: string | undefined,
): string {
  const start = listTasks(parseMarkdown(markdown))[position]?.node.position?.start.offset;
  if (start === undefined) return markdown;
  // Nothing before the box, such as "- " or "1. ", can have a bracket.
  const boxEnd = markdown.indexOf('[', start) + 3;
  const [space = ''] = /^[ \t]*/.exec(markdown.slice(boxEnd)) ?? [];
  const words = markdown.slice(boxEnd + space.length).replace(TASK_PHOTO, '');
  const picture = photo ? `${writePhoto(photo)} ` : '';
  return `${markdown.slice(0, boxEnd)}${space || ' '}${picture}${words}`;
}

/** Takes a picture from the start of a task's own words. */
export function takePhoto(nodes: PhrasingContent[]): { photo?: string; rest: PhrasingContent[] } {
  const [first, next, ...others] = nodes;
  const photo = first?.type === 'image' ? photoIdOf(first.url) : undefined;
  if (!photo) return { rest: nodes };
  if (next?.type !== 'text') return { photo, rest: next ? [next, ...others] : [] };
  const value = next.value.trimStart();
  return { photo, rest: value ? [{ ...next, value }, ...others] : others };
}
