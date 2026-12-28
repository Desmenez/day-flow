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
