import type { Nodes, RootContent } from 'mdast';

import { parseMarkdown } from './parse-markdown';

const INLINE = new Set([
  'text',
  'strong',
  'emphasis',
  'delete',
  'inlineCode',
  'link',
] satisfies Nodes['type'][] as string[]);

/**
 * A new line within a paragraph is kept only directly in it. `canWrap` also allows one that is
 * written without two spaces before it.
 */
const isSimpleText = (node: Nodes, canBreak = false, canWrap = false): boolean => {
  if (node.type === 'link' && node.title) return false;
  // The editor would join these lines, such as a step and its explanation.
  if (node.type === 'text' && node.value.includes('\n')) return false;
  if (!('children' in node)) return true;
  return node.children.every(
    (child) =>
      (canBreak && child.type === 'break') ||
      (canWrap && child.type === 'text') ||
      (INLINE.has(child.type) && isSimpleText(child)),
  );
};

/** Whether the editor can hold this part of a text. */
export function isSimpleBlock(node: RootContent, canWrap = false): boolean {
  if (node.type === 'paragraph') return isSimpleText(node, true, canWrap);
  if (node.type === 'heading') return isSimpleText(node);
  if (node.type !== 'list') return false;
  const isTask = typeof node.children[0]?.checked === 'boolean';
  return (
    (!node.ordered || (node.start === 1 && !isTask)) &&
    node.children.every(({ children: [first, ...others], checked }) => {
      const isSameKind = (typeof checked === 'boolean') === isTask;
      return (
        isSameKind && others.length === 0 && first?.type === 'paragraph' && isSimpleText(first)
      );
    })
  );
}

/**
 * Whether the editor for own activities can hold everything in this text. It has no tables,
 * pictures or lists inside lists, for example, and would turn them into plain lines.
 */
export const fitsRichText = (markdown: string): boolean =>
  parseMarkdown(markdown).children.every((node) => isSimpleBlock(node));
