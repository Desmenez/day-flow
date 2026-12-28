const CHARACTER_WIDTH = 8.5;
const CELL_PADDING = 24;
const MIN_WIDTH = 72;
const MAX_WIDTH = 220;

/** Column widths from the longest text in each, stretched to fill the space if they are narrow. */
export function getColumnWidths(rows: string[][], availableWidth: number): number[] {
  const columnCount = Math.max(0, ...rows.map((row) => row.length));
  const widths = Array.from({ length: columnCount }, (_, column) => {
    const longest = Math.max(...rows.map((row) => visibleLength(row[column] ?? '')));
    return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, longest * CHARACTER_WIDTH + CELL_PADDING));
  });
  const total = widths.reduce((sum, width) => sum + width, 0);
  const stretch = Math.max(1, availableWidth / total);
  return widths.map((width) => width * stretch);
}

/** Thai vowels and tone marks above and below a letter take no width of their own. */
function visibleLength(text: string): number {
  return text.replace(/\p{Mn}/gu, '').length;
}
