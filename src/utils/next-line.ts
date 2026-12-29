/** The first line after this one that isn't empty. */
export function nextLine(lines: readonly string[], index: number): string | undefined {
  for (let next = index + 1; next < lines.length; next += 1) {
    if (lines[next]?.trim()) return lines[next];
  }
  return undefined;
}
