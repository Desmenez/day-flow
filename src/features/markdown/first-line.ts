import { wordsOf } from './mini-app';
import { parseMarkdown } from './parse-markdown';

/** The first words, without formatting. */
export const firstLineOf = (markdown: string): string =>
  parseMarkdown(markdown)
    .children.map((node) => (node.type === 'yaml' ? '' : wordsOf(node).trim()))
    .find(Boolean)
    ?.split('\n')[0] ?? '';
