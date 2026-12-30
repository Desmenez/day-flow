import type { PhrasingContent, RootContent } from 'mdast';
import { gfmToMarkdown } from 'mdast-util-gfm';
import { toMarkdown } from 'mdast-util-to-markdown';
import { toString } from 'mdast-util-to-string';

import { parseMarkdown } from '../parse-markdown';

/** Words with formatting such as "**Mix** well", and the same words as the user sees them. */

export const writeNodes = (nodes: RootContent[]): string =>
  toMarkdown(
    { type: 'root', children: nodes },
    { extensions: [gfmToMarkdown()], bullet: '-', listItemIndent: 'one' },
  ).trimEnd();

export const writeInline = (children: PhrasingContent[]): string =>
  children.length > 0 ? writeNodes([{ type: 'paragraph', children }]) : '';

/** Plain words, with the signs in them that would mean something in Markdown made harmless. */
export const writePlain = (text: string): string => {
  const words = text.trim();
  return words ? writeInline([{ type: 'text', value: words }]) : '';
};

const START = 'x ';

/** Reads words that stand within a line, where "1." or "-" at the start is nothing special. */
export function parseInline(markdown: string): PhrasingContent[] {
  const [first] = parseMarkdown(START + markdown).children;
  if (first?.type !== 'paragraph') return [{ type: 'text', value: markdown }];
  const [start, ...others] = first.children;
  if (start?.type !== 'text') return first.children;
  const value = start.value.slice(START.length);
  return value ? [{ type: 'text', value }, ...others] : others;
}

const plainOf = (nodes: PhrasingContent[]): string =>
  nodes.map((node) => (node.type === 'break' ? '\n' : toString(node))).join('');

export const readPlain = (markdown: string): string => plainOf(parseInline(markdown)).trim();

function replaceWords(nodes: PhrasingContent[], text: string): PhrasingContent[] {
  const [only, ...others] = nodes;
  const isWrapper =
    only?.type === 'strong' ||
    only?.type === 'emphasis' ||
    only?.type === 'delete' ||
    only?.type === 'link';
  // Such as a name that is bold as a whole.
  if (isWrapper && others.length === 0) {
    return [{ ...only, children: replaceWords(only.children, text) as [] }];
  }
  return [{ type: 'text', value: text }];
}

/** Gives a text other words. If all of it was bold or a link, it still is. */
export function changePlain(markdown: string, text: string): string {
  const words = text.replace(/\s*\n\s*/g, ' ').trim();
  if (words === readPlain(markdown)) return markdown;
  return words ? writeInline(replaceWords(parseInline(markdown), words)) : '';
}

/** Joins everything to one paragraph, for places that have no room for more, such as a step. */
export function toOneParagraph(markdown: string): string {
  const { children } = parseMarkdown(markdown);
  const [only, ...others] = children;
  if (!only) return '';
  if (only.type === 'paragraph' && others.length === 0) return markdown.trim();
  const nodes = children.flatMap((node, index): PhrasingContent[] => {
    const words: PhrasingContent[] =
      node.type === 'paragraph' || node.type === 'heading'
        ? node.children
        : node.type === 'list'
          ? node.children.flatMap((item, at): PhrasingContent[] => [
              ...(at > 0 ? [{ type: 'break' } as const] : []),
              { type: 'text', value: `• ${toString(item)}` },
            ])
          : [{ type: 'text', value: toString(node) }];
    return index > 0 ? [{ type: 'break' }, ...words] : words;
  });
  return writeInline(nodes);
}
