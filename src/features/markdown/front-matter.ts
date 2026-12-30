import type { Root } from 'mdast';
import { parse as parseYaml } from 'yaml';

export type FrontMatter = {
  title?: string;
  description?: string;
  /** One or more, with commas and the main one first. */
  category?: string;
  durationMinutes?: number;
  tags?: string[];
};

export type FrontMatterResult =
  { status: 'none' } | { status: 'invalid' } | { status: 'ok'; values: FrontMatter };

export const MAX_DURATION_MINUTES = 24 * 60;

/** Reads the fields the app understands. Others are ignored, and stay in the Markdown. */
export function readFrontMatter(root: Root): FrontMatterResult {
  const [first] = root.children;
  return first?.type === 'yaml' ? readDetails(first.value) : { status: 'none' };
}

/** The same from the lines between the two "---". */
export function readDetails(yaml: string): FrontMatterResult {
  let data: unknown;
  try {
    data = parseYaml(yaml);
  } catch {
    return { status: 'invalid' };
  }
  if (data === null) return { status: 'none' };
  if (typeof data !== 'object' || Array.isArray(data)) return { status: 'invalid' };

  const fields = data as Record<string, unknown>;
  return {
    status: 'ok',
    values: {
      title: toText(fields.title),
      description: toText(fields.description),
      category: toText(
        Array.isArray(fields.category) ? fields.category.join(', ') : fields.category,
      ),
      durationMinutes: toMinutes(fields.duration),
      tags: toTags(fields.tags),
    },
  };
}

function toText(value: unknown): string | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  return String(value).trim() || undefined;
}

/** Accepts 30, "30" and "30 minutes". Anything less certain is left for the user to fill in. */
function toMinutes(value: unknown): number | undefined {
  const match = /^(\d+)\s*(m|mins?|minutes?|นาที)?$/i.exec(toText(value) ?? '');
  const minutes = Number(match?.[1]);
  return minutes >= 1 && minutes <= MAX_DURATION_MINUTES ? minutes : undefined;
}

function toTags(value: unknown): string[] | undefined {
  const items: unknown[] = Array.isArray(value) ? value : (toText(value)?.split(',') ?? []);
  const names = items.map(toText).filter((name) => name !== undefined);
  return names.length > 0 ? names : undefined;
}
