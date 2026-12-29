import type { MiniApp } from '@/features/markdown/mini-app';

export const MINI_APP_LINE = 'mini app:';
export const END_MINI_APP_LINE = 'end of mini app';
/** Stands in the text for a mini app, until everything else in the text is checked. */
export const MINI_APP_MARK = '\uE000';

/** A page that does one thing is about 5 to 20 KB. */
const MAX_CODE_LENGTH = 100_000;
/** A longer line is always code. Checking it against the patterns could take very long. */
const MAX_LINE_LENGTH = 500;

const START = /^\W*mini app\W*:(.*)$/i;
const END = /^\W*end of mini app\W*$/i;
const HTML_FENCE = /^\s*(?:`{3,}|~{3,})\s*html\b/i;
const FENCE = /^\s*(?:`{3,}|~{3,})\s*\w*\s*$/;
const isLike = (pattern: RegExp, line = '') => line.length <= MAX_LINE_LENGTH && pattern.test(line);

const nextFilled = (lines: string[], from: number) => {
  let index = from;
  while (index < lines.length && !lines[index]?.trim()) index += 1;
  return index;
};

/**
 * Takes the code of mini apps out of an answer, because it isn't Markdown and could be mistaken
 * for part of it. Each leaves a line with its number between two marks. A mini app is `undefined`
 * if its end is missing or it is too large.
 *
 * `startsNext` says where something else begins, so a missing end doesn't take the rest with it.
 */
export function takeMiniApps(
  lines: string[],
  startsNext: (index: number) => boolean,
): { lines: string[]; miniApps: (MiniApp | undefined)[] } {
  const kept: string[] = [];
  const miniApps: (MiniApp | undefined)[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index] ?? '';
    const isNamed = isLike(START, line);
    if (!isNamed && !isLike(HTML_FENCE, line)) {
      kept.push(line);
      index += 1;
      continue;
    }
    let first = nextFilled(lines, index + 1);
    const isFenced = !isNamed || isLike(FENCE, lines[first]);
    if (isNamed && isFenced) first = nextFilled(lines, first + 1);
    // Only words about a mini app, or a piece of code.
    if (first < lines.length && !lines[first]?.trim().startsWith('<')) {
      kept.push(line);
      index += 1;
      continue;
    }

    const { end, next } = findEnd(lines, first, isFenced, startsNext);
    const code = end === undefined ? '' : lines.slice(first, end).join('\n').trimEnd();
    const isUsable = code !== '' && code.length <= MAX_CODE_LENGTH;
    const title = isNamed ? (START.exec(line)?.[1] ?? '').replace(/^[\s*_]+|[\s*_]+$/g, '') : '';
    kept.push('', `${MINI_APP_MARK}${miniApps.length}${MINI_APP_MARK}`, '');
    miniApps.push(isUsable ? { title: title || titleIn(code), code } : undefined);
    index = next;
  }
  return { lines: kept, miniApps };
}

/** `end` is the line after the code, and `next` the first line that isn't about it. */
function findEnd(
  lines: string[],
  first: number,
  isFenced: boolean,
  startsNext: (index: number) => boolean,
): { end?: number; next: number } {
  for (let index = first; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    if (isLike(END, line)) {
      const hasFence = isFenced && isLike(FENCE, lines[index - 1]);
      return { end: hasFence ? index - 1 : index, next: index + 1 };
    }
    const isPageEnd = line.trimEnd().toLowerCase().endsWith('</html>');
    if (isPageEnd || (isFenced && isLike(FENCE, line))) {
      let next = index + 1;
      const after = nextFilled(lines, next);
      if (isPageEnd && isFenced && isLike(FENCE, lines[after])) next = after + 1;
      const last = nextFilled(lines, next);
      if (isLike(END, lines[last])) next = last + 1;
      return { end: isPageEnd ? index + 1 : index, next };
    }
    if (startsNext(index)) return { next: index };
  }
  return { next: lines.length };
}

const titleIn = (code: string) => /<title>([^<]{1,200})<\/title>/i.exec(code)?.[1]?.trim() ?? '';
