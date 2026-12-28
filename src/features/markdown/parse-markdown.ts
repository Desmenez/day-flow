import type { Root } from 'mdast';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { frontmatterFromMarkdown } from 'mdast-util-frontmatter';
import { gfmFromMarkdown } from 'mdast-util-gfm';
import { frontmatter } from 'micromark-extension-frontmatter';
import { gfm } from 'micromark-extension-gfm';

const extensions = [gfm(), frontmatter(['yaml'])];
const mdastExtensions = [gfmFromMarkdown(), frontmatterFromMarkdown(['yaml'])];

let last: { source: string; root: Root } | undefined;

/**
 * Turns Markdown into a syntax tree. Any text is valid Markdown, so this doesn't fail.
 *
 * Remembers the last document, because starting an activity reads the text that the
 * template screen has just shown, and the activity screen then shows it again.
 * Treat the tree as read-only.
 */
export function parseMarkdown(source: string): Root {
  if (last?.source === source) return last.root;
  const root = fromMarkdown(source, { extensions, mdastExtensions });
  last = { source, root };
  return root;
}
