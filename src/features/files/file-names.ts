const MAX_LENGTH = 60;

/** A title as the name of a file, without the characters that phones and computers refuse. */
export function fileNameFor(title: string): string {
  const safe = title
    .replace(/[\\/:*?"<>|\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[. ]+/, '');
  const short = [...safe].slice(0, MAX_LENGTH).join('');
  return short.replace(/[. ]+$/, '') || 'dayflow';
}

/** Names for several files in one folder. Capitals don't make a name different on Windows. */
export function uniqueFileNames(titles: string[]): string[] {
  const used = new Set<string>();
  return titles.map((title) => {
    const base = fileNameFor(title);
    let name = `${base}.md`;
    for (let copy = 2; used.has(name.toLowerCase()); copy += 1) name = `${base} (${copy}).md`;
    used.add(name.toLowerCase());
    return name;
  });
}

const two = (value: number) => String(value).padStart(2, '0');

/** For example "2026-12-28-1805". */
export function fileMoment(now: Date): string {
  const date = [now.getFullYear(), two(now.getMonth() + 1), two(now.getDate())].join('-');
  return `${date}-${two(now.getHours())}${two(now.getMinutes())}`;
}
