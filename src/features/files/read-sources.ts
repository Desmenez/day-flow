import {
  readDocument,
  type FindCategoryId,
  type ImportedActivity,
  type ImportedTemplate,
} from './file-format';
import { isZip, MAX_TEXT_BYTES, MAX_ZIP_BYTES, readZip, type ZipProblem } from './zip';

/** A file the user chose, or text from another app. A file is read only if it isn't too big. */
export type Source = { name: string; size: number; read: () => Uint8Array } | { text: string };

export type FileProblem =
  | 'unreadable'
  | 'tooBig'
  | 'notText'
  | 'empty'
  | 'type'
  | 'newer'
  | 'copy'
  | 'noTexts'
  | `zip.${ZipProblem}`;

export type ReadResult = {
  templates: ImportedTemplate[];
  /** Only when it is the one thing that was chosen. */
  activity?: ImportedActivity;
  problems: { name: string; problem: FileProblem }[];
  /** Activities among several files, which are not imported together. */
  activitiesLeft: number;
  /** Files in a ZIP that aren't texts, such as pictures. */
  othersLeft: number;
};

const SQLITE_HEADER = 'SQLite format 3\0';
const isDatabase = (bytes: Uint8Array) =>
  [...SQLITE_HEADER].every((char, i) => bytes[i] === char.charCodeAt(0));
/** Texts too, but not ones that are for reading. */
const OTHER_TYPES = /\.(html?|xml|svg|json|csv|rtf|ics|vcf|js|css)$/i;

/** Reads everything the user chose. A file that can't be read doesn't stop the others. */
export function readSources(sources: Source[], findCategoryId: FindCategoryId): ReadResult {
  const result: ReadResult = { templates: [], problems: [], activitiesLeft: 0, othersLeft: 0 };
  const activities: ImportedActivity[] = [];
  let hasZip = false;

  const addText = (text: string, name?: string) => {
    const fail = (problem: FileProblem) => result.problems.push({ name: name ?? '', problem });
    if (!text.trim()) return void fail('empty');
    const document = readDocument(text, { fileName: name, findCategoryId });
    if (document.kind === 'newer') fail('newer');
    else if (document.kind === 'activity') activities.push(document);
    else result.templates.push(document);
  };
  const addBytes = (bytes: Uint8Array, name: string) => {
    const fail = (problem: FileProblem) => result.problems.push({ name, problem });
    if (isDatabase(bytes)) return void fail('copy');
    if (OTHER_TYPES.test(name)) return void fail('type');
    if (bytes.length > MAX_TEXT_BYTES) return void fail('tooBig');
    const text = decode(bytes);
    if (text === undefined) return void fail('notText');
    addText(text, name);
  };

  for (const source of sources) {
    if ('text' in source) {
      if (source.text.length > MAX_TEXT_BYTES) {
        result.problems.push({ name: '', problem: 'tooBig' });
      } else addText(source.text);
      continue;
    }
    const { name } = source;
    if (source.size > MAX_ZIP_BYTES) {
      result.problems.push({ name, problem: 'tooBig' });
      continue;
    }
    let bytes: Uint8Array;
    try {
      bytes = source.read();
    } catch (error) {
      // For example a file in the cloud, without a connection.
      console.warn('A file could not be read', error);
      result.problems.push({ name, problem: 'unreadable' });
      continue;
    }
    if (!isZip(bytes)) {
      addBytes(bytes, name);
      continue;
    }
    hasZip = true;
    const contents = readZip(bytes);
    if ('problem' in contents) {
      result.problems.push({ name, problem: `zip.${contents.problem}` });
      continue;
    }
    if (contents.files.length + contents.tooBig.length === 0) {
      result.problems.push({ name, problem: 'noTexts' });
      continue;
    }
    contents.files.forEach((file) => addBytes(file.bytes, file.name));
    contents.tooBig.forEach((file) => result.problems.push({ name: file, problem: 'tooBig' }));
    result.othersLeft += contents.others;
  }

  const isOnlyOne = !hasZip && sources.length === 1;
  if (isOnlyOne) result.activity = activities[0];
  else result.activitiesLeft = activities.length;
  return result;
}

function decode(bytes: Uint8Array): string | undefined {
  // No text has this byte, and every other kind of file has plenty.
  if (bytes.includes(0)) return undefined;
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/, '');
  } catch {
    return undefined;
  }
}
