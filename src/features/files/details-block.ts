import { isNode, parseDocument, stringify, type Document } from 'yaml';

import { readDetails } from '@/features/markdown/front-matter';

/** The fields of a template or an activity, as they are at the top of a file. */
export type Details = {
  title: string;
  description: string;
  category: string;
  durationMinutes: number | null;
  /** Empty for an activity, which has none. */
  tags?: string[];
};

/** What only Dayflow reads. It is under one name, so it can't meet a field of the user. */
export type DayflowFields = Record<string, unknown>;

export const DAYFLOW_KEY = 'dayflow';
const HEADER_KEY = 'header';
const DETAIL_KEYS = ['title', 'description', 'category', 'duration', 'tags'];

/** The same rule as the Markdown parser, without reading the whole text. */
const BLOCK = /^---[ \t]*\r?\n(?:([\s\S]*?)\r?\n)??---[ \t]*(?=\r?\n|$)/;

/** Splits a text into the lines between the first two "---", and what comes after them. */
export function splitBlock(markdown: string): { yaml: string | undefined; rest: string } {
  const match = BLOCK.exec(markdown);
  if (!match) return { yaml: undefined, rest: markdown };
  return { yaml: match[1] ?? '', rest: markdown.slice(match[0].length) };
}

/** The fields of a block, or nothing if it can't be read as fields. */
export function readFields(yaml: string): Record<string, unknown> | undefined {
  try {
    const document = parseDocument(yaml);
    if (document.errors.length > 0) return undefined;
    const data: unknown = document.toJS();
    if (data === null || data === undefined) return {};
    return typeof data === 'object' && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  }
}

const isMap = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const print = (document: Document) => document.toString({ lineWidth: 0 });

/**
 * Puts the details at the top of a text. The text itself, and other fields that are already
 * there, stay as they are.
 */
export function writeDetails(markdown: string, details: Details, dayflow: DayflowFields): string {
  const { yaml, rest } = splitBlock(markdown);
  const values: Record<string, unknown> = {
    title: details.title,
    description: details.description || undefined,
    category: details.category,
    duration: details.durationMinutes ?? undefined,
  };
  if (details.tags) values.tags = details.tags.length > 0 ? details.tags : undefined;

  if (yaml === undefined) {
    const block = stringify(
      dropEmpty({ ...values, [DAYFLOW_KEY]: { ...dayflow, [HEADER_KEY]: 'added' } }),
      { lineWidth: 0 },
    );
    return `---\n${block}---\n\n${rest}`;
  }

  const fields = readFields(yaml);
  if (!fields) return writeWithComment(yaml, rest, values, dayflow);

  const document = parseDocument(yaml);
  if (!isMap(document.toJS())) document.contents = document.createNode({}) as never;
  const written = readDetails(yaml);
  const current = written.status === 'ok' ? written.values : {};
  const isSame: Record<string, boolean> = {
    title: current.title === details.title,
    description: current.description === details.description,
    category: current.category === details.category,
    duration: current.durationMinutes === details.durationMinutes,
    tags: JSON.stringify(current.tags) === JSON.stringify(details.tags),
  };
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) document.delete(key);
    else if (!isSame[key]) {
      const node = document.createNode(value);
      const old: unknown = document.get(key, true);
      if (isNode(old)) {
        node.comment = old.comment;
        node.commentBefore = old.commentBefore;
      }
      document.set(key, node);
    }
  }
  const own = fields[DAYFLOW_KEY];
  if (own !== undefined && own !== null && !isMap(own)) {
    // A field of the user with our name. It can only stay as a comment.
    const line = ` ${JSON.stringify({ [DAYFLOW_KEY]: own })}`;
    document.comment = document.comment ? `${document.comment}\n${line}` : line;
  }
  document.delete(DAYFLOW_KEY);
  document.set(DAYFLOW_KEY, document.createNode(dayflow));
  try {
    return `---\n${print(document)}---${rest}`;
  } catch {
    // For example, another field refers to one that was replaced.
    return writeWithComment(yaml, rest, values, dayflow);
  }
}

/** Keeps fields that can't be used word for word, as a comment. */
function writeWithComment(
  yaml: string,
  rest: string,
  values: Record<string, unknown>,
  dayflow: DayflowFields,
): string {
  const block = stringify(dropEmpty({ ...values, [DAYFLOW_KEY]: dayflow }), { lineWidth: 0 });
  const comment = yaml.split(/\r?\n/).map((line) => `# ${line}`.trimEnd());
  return `---\n${block}${comment.join('\n')}\n---${rest}`;
}

const dropEmpty = (values: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined));

/** What Dayflow wrote about a file, or nothing if the file isn't from Dayflow. */
export function readDayflowFields(markdown: string): DayflowFields | undefined {
  const { yaml } = splitBlock(markdown);
  const fields = yaml === undefined ? undefined : readFields(yaml);
  const dayflow = fields?.[DAYFLOW_KEY];
  return isMap(dayflow) ? dayflow : undefined;
}

/**
 * Removes what an export added. The block goes too if Dayflow wrote all of it, or with
 * `dropDetails` if nothing in it is the user's own.
 */
export function removeDayflowFields(
  markdown: string,
  { dropDetails = false }: { dropDetails?: boolean } = {},
): string {
  const { yaml, rest } = splitBlock(markdown);
  const fields = yaml === undefined ? undefined : readFields(yaml);
  if (yaml === undefined || !fields) return markdown;
  const dayflow = isMap(fields[DAYFLOW_KEY]) ? fields[DAYFLOW_KEY] : undefined;
  if (!dayflow && !dropDetails) return markdown;

  const hasOwnFields = Object.keys(readOwnFields(yaml)).length > 0;
  const isAdded = dayflow?.[HEADER_KEY] === 'added';
  const mayHaveComments = /^\s*#/m.test(yaml);
  if (!hasOwnFields && (isAdded || (dropDetails && !mayHaveComments))) {
    return rest.replace(/^(\r?\n){0,2}/, '');
  }
  const document = parseDocument(yaml);
  if (dayflow) document.delete(DAYFLOW_KEY);
  return `---\n${print(document)}---${rest}`;
}

/** The user's own fields at the top of a text, which the app doesn't use. */
export function readOwnFields(yaml: string | undefined): Record<string, unknown> {
  const fields = yaml === undefined ? undefined : readFields(yaml);
  return Object.fromEntries(
    Object.entries(fields ?? {}).filter(
      ([key]) => key !== DAYFLOW_KEY && !DETAIL_KEYS.includes(key),
    ),
  );
}
