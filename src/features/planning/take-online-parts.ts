import { readOnlinePart, writeOnlinePart } from '@/features/markdown/online-part';

/** Each asks a website when the plan is opened. */
const MAX_PARTS = 6;
/** An assistant can put a list mark or bold around the line. */
const LINE = /^\s*(?:[-*•]\s+(?:\[[ x]?\]\s*)?)?[*_`]*\s*(🌐.*?)[*_`\s]*$/iu;

/** Puts every line for online data in a paragraph of its own, or takes it out. */
export function takeOnlineParts(
  text: string,
  isWanted: boolean,
): { text: string; note?: 'onlineOff' | 'onlineMany' } {
  let placed = 0;
  let leftOut = 0;
  const lines = text.split('\n').flatMap((line) => {
    const found = line.length > 200 ? undefined : LINE.exec(line)?.[1];
    const part = found ? readOnlinePart(found.replace(/[*_`]+/g, '')) : undefined;
    if (!part) return [line];
    if (isWanted && placed < MAX_PARTS) {
      placed += 1;
      return ['', writeOnlinePart(part), ''];
    }
    leftOut += 1;
    return [''];
  });
  if (placed + leftOut === 0) return { text };
  const clean = lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (leftOut === 0) return { text: clean };
  return { text: clean, note: isWanted ? 'onlineMany' : 'onlineOff' };
}
