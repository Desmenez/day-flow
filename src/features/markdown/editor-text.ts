import { toString } from 'mdast-util-to-string';

import { parseMarkdown } from './parse-markdown';
import { splitCover } from './photo-text';
import { toRichText } from './rich-text';
import { fitsRichText } from './rich-text-limits';
import { writeTicks } from './write-ticks';

/** `html` is for the visual editor. `markdown` is for text that has more than it can hold. */
export type EditorText = ({ html: string } | { markdown: string }) & {
  /** The ID of the picture above it, which isn't part of the text while editing. */
  cover?: string;
};

/** Chooses the editor that changes nothing by itself. `checked` has the ticks, in order. */
export function toEditorText(markdown: string, checked: readonly boolean[]): EditorText {
  const { cover, text } = splitCover(markdown);
  return fitsRichText(text)
    ? { html: toRichText(text, checked), cover }
    : { markdown: writeTicks(text, checked), cover };
}

/** The first words, without formatting. */
export const firstLineOf = (markdown: string): string =>
  parseMarkdown(markdown)
    .children.map((node) => (node.type === 'yaml' ? '' : toString(node).trim()))
    .find(Boolean)
    ?.split('\n')[0] ?? '';
