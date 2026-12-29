import type { Paragraph } from 'mdast';
import { toString } from 'mdast-util-to-string';

/**
 * A line of a plan that Dayflow fills with data from the internet, such as
 * "🌐 weather: Chiang Mai". In the text it is an ordinary line, so the user can write, change or
 * delete it. The globe is what makes it one: "map: ..." in an older plan stays text.
 */
export type OnlinePart =
  | { kind: 'weather' | 'map' | 'photos'; words: string }
  | { kind: 'currency'; amount: number; from: string; to: string };

const PART = /^\s*🌐\uFE0F?\s*(weather|map|photos?|currency)\s*:\s*(\S.*?)\s*$/iu;
const CURRENCY = /^([\d.,]*)\s*([a-z]{3})\s*(?:to|in|=|→|->)\s*([a-z]{3})$/i;
const MAX_WORDS_LENGTH = 100;

export function readOnlinePart(line: string): OnlinePart | undefined {
  // Checking a long line against the patterns could take very long.
  if (line.length > MAX_WORDS_LENGTH + 40) return undefined;
  const [, name = '', words = ''] = PART.exec(line) ?? [];
  if (!name || words.length > MAX_WORDS_LENGTH) return undefined;
  const kind = name.toLowerCase();
  if (kind === 'currency') {
    const [, written = '', from = '', to = ''] = CURRENCY.exec(words) ?? [];
    const amount = written ? Number(written.replace(/,/g, '')) : 1;
    if (!from || !(amount > 0)) return undefined;
    return { kind, amount, from: from.toUpperCase(), to: to.toUpperCase() };
  }
  // Without a letter or number there is nothing to look for.
  if (!/[\p{L}\p{N}]/u.test(words)) return undefined;
  return { kind: kind === 'weather' || kind === 'map' ? kind : 'photos', words };
}

export const writeOnlinePart = (part: OnlinePart): string =>
  part.kind === 'currency'
    ? `🌐 currency: ${part.amount} ${part.from} to ${part.to}`
    : `🌐 ${part.kind}: ${part.words}`;

/** Only if every line of the paragraph is one. Otherwise it is text. */
export function readOnlineParts({ children }: Paragraph): OnlinePart[] | undefined {
  const text = children.map((node) => (node.type === 'break' ? '\n' : toString(node))).join('');
  if (!text.trimStart().startsWith('🌐')) return undefined;
  const parts = text.split('\n').map(readOnlinePart);
  return parts.every((part) => part !== undefined) ? parts : undefined;
}
