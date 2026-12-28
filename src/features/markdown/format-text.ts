export type TextSelection = { start: number; end: number };
export type Format = 'heading' | 'bullet' | 'number' | 'task' | 'bold';

const LINE_PREFIX: Record<Exclude<Format, 'bold'>, string> = {
  heading: '## ',
  bullet: '- ',
  number: '1. ',
  task: '- [ ] ',
};

const ANY_PREFIX = /^(\s*)(?:[-*+] \[[ xX]\] |[-*+] |\d+[.)] |#{1,6} )?/;

/** Applies a toolbar button to the selected lines, or to the selected words for bold. */
export function formatText(
  text: string,
  { start, end }: TextSelection,
  format: Format,
): { text: string; selection: TextSelection } {
  if (format === 'bold') {
    const selected = text.slice(start, end);
    return {
      text: `${text.slice(0, start)}**${selected}**${text.slice(end)}`,
      selection: { start: start + 2, end: end + 2 },
    };
  }

  const prefix = LINE_PREFIX[format];
  const from = text.lastIndexOf('\n', start - 1) + 1;
  const nextBreak = text.indexOf('\n', end);
  const to = nextBreak === -1 ? text.length : nextBreak;
  const lines = text.slice(from, to).split('\n');

  const changed = lines
    .map((line) => {
      if (line.trim() === '' && lines.length > 1) return line;
      const [current = '', indent = ''] = ANY_PREFIX.exec(line) ?? [];
      const content = line.slice(current.length);
      // Pressing the same button again removes the formatting.
      return current === indent + prefix ? indent + content : indent + prefix + content;
    })
    .join('\n');

  const cursor = from + changed.length;
  return {
    text: text.slice(0, from) + changed + text.slice(to),
    selection: { start: cursor, end: cursor },
  };
}
