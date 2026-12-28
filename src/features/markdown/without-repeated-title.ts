import type { RootContent } from 'mdast';
import { toString } from 'mdast-util-to-string';

/** Drops the first heading if it only repeats a title that is already on screen. */
export function withoutRepeatedTitle(nodes: RootContent[], title?: string): RootContent[] {
  const index = nodes.findIndex((node) => node.type !== 'yaml');
  const first = nodes[index];
  const isRepeated =
    first?.type === 'heading' && first.depth === 1 && toString(first).trim() === title?.trim();
  return isRepeated ? nodes.filter((node) => node !== first) : nodes;
}
