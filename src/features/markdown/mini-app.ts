import type { Nodes } from 'mdast';
import { toString } from 'mdast-util-to-string';

import { parseMarkdown } from './parse-markdown';

/**
 * A small web page that an assistant wrote for a plan, such as a servings calculator. In the text
 * it is an ordinary code block, "```html mini app: Title". Only this name makes it run: any other
 * code stays code. No React or phone code here.
 */
export type MiniApp = { title: string; code: string };

const NAME = /^mini app\s*:\s*(.*)$/i;
/** Its place in a text that is being edited. The user can move, rename or delete the line. */
const PLACE = /^[ \t]*\[mini app (\d{1,3})(?:\s*:\s*([^\]\n]*))?\][ \t]*$/gim;
const MAX_TITLE_LENGTH = 60;

/** The title stands behind the fence, where some signs would end or change it. */
const cleanTitle = (title: string) =>
  title
    .replace(/[^\p{L}\p{M}\p{N} .,:+/()'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_TITLE_LENGTH)
    .trim();

export function writeMiniApp({ title, code }: MiniApp): string {
  const ticks = [...code.matchAll(/`{3,}/g)].map(([found]) => found.length);
  const fence = '`'.repeat(Math.max(2, ...ticks) + 1);
  return `${fence}html mini app: ${cleanTitle(title)}\n${code}\n${fence}`;
}

/** `title` is empty if the assistant gave none. */
export function readMiniApp(node: Nodes): MiniApp | undefined {
  if (node.type !== 'code' || node.lang?.toLowerCase() !== 'html') return undefined;
  const title = NAME.exec(node.meta ?? '')?.[1];
  return title === undefined || !node.value.trim() ? undefined : { title, code: node.value };
}

/** Only those that are shown as one. In a list or quote, they are code. */
export const listMiniApps = (markdown: string): MiniApp[] =>
  parseMarkdown(markdown).children.flatMap((node) => readMiniApp(node) ?? []);

/** The words of a part of a text. Of a mini app only its title, because its code isn't text. */
export const wordsOf = (node: Nodes): string => readMiniApp(node)?.title ?? toString(node);

/** Puts a short line in place of each mini app, so that nobody has to edit around its code. */
export function hideMiniApps(markdown: string): { text: string; miniApps: MiniApp[] } {
  const miniApps: MiniApp[] = [];
  let text = '';
  let end = 0;
  for (const node of parseMarkdown(markdown).children) {
    const miniApp = readMiniApp(node);
    const [from, to] = [node.position?.start.offset, node.position?.end.offset];
    if (!miniApp || from === undefined || to === undefined) continue;
    miniApps.push(miniApp);
    text += `${markdown.slice(end, from)}[mini app ${miniApps.length}: ${miniApp.title}]`;
    end = to;
  }
  return { text: text + markdown.slice(end), miniApps };
}

/** The opposite of `hideMiniApps`. */
export function restoreMiniApps(text: string, miniApps: readonly MiniApp[]): string {
  if (miniApps.length === 0) return text;
  return text.replace(PLACE, (line, number: string, title: string | undefined) => {
    const miniApp = miniApps[Number(number) - 1];
    return miniApp ? writeMiniApp({ ...miniApp, title: title ?? miniApp.title }) : line;
  });
}
