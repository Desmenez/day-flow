import { nextLine } from '@/utils/next-line';

/**
 * AI assistants often return a whole document inside a code block, which would
 * show all of it as code. Removes that outer block and changes nothing inside.
 */
export function unwrapCodeFence(source: string): string {
  const lines = source.trim().split('\n');
  const opening = /^(`{3,}|~{3,})\s*(markdown|md)?\s*$/i.exec(lines[0] ?? '');
  const closing = /^(`{3,}|~{3,})\s*$/.exec(lines.at(-1) ?? '');
  const fence = opening?.[1];
  const closingFence = closing?.[1];
  if (!fence || !closingFence?.startsWith(fence) || lines.length < 3) return source;

  const inner = lines.slice(1, -1);
  const isLabelled = opening[2] !== undefined;
  // Without a "markdown" label, a second fence means these are separate code blocks.
  if (!isLabelled && inner.some((line) => line.startsWith(fence))) return source;
  return `${inner.join('\n')}\n`;
}

/**
 * The document in a code block when there is other text around it, such as "Here is your recipe".
 * Only a block that starts with details between two "---" is certain to be the document.
 */
export function findFencedDocument(source: string): string | undefined {
  // It starts with its own details, so nothing is around it.
  if (source.trimStart().startsWith('---')) return undefined;
  const lines = source.split(/\r?\n/);
  const isOpening = (line: string) => /^(`{3,}|~{3,})[ \t]*(markdown|md|yaml)?[ \t]*$/i.exec(line);
  const start = lines.findIndex(
    (line, index) => isOpening(line) !== null && nextLine(lines, index)?.trim() === '---',
  );
  const fence = isOpening(lines[start] ?? '')?.[1];
  if (!fence) return undefined;
  // The last one, because the document can have code blocks of its own.
  const end = lines.findLastIndex((line) => line.trimEnd() === fence);
  return end > start + 1
    ? `${lines
        .slice(start + 1, end)
        .join('\n')
        .trimStart()}\n`
    : undefined;
}
