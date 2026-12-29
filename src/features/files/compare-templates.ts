import type {
  Template,
  TemplateInput,
  TemplateImport,
} from '@/db/repositories/template-repository';

import { contentKey, type ImportedTemplate, type Note } from './file-format';

/** What to do with a template from a file. "both" keeps the user's own and adds this one. */
export type Choice = 'add' | 'both' | 'update' | 'skip';

export type ImportRow = {
  input: TemplateInput;
  notes: Note[];
  /** `same` is already in the Library, and `changed` is there with other content. */
  state: 'new' | 'same' | 'changed';
  /** The ID to give a new one, so that it is recognised next time. */
  id?: string;
  /** The user's own template, if it changed. */
  existingId?: string;
  /** Another template already has this title. */
  hasSameTitle: boolean;
};

const titleKey = (title: string) => title.trim().toLowerCase();

/** Finds out which templates are already in the Library. Changes nothing. */
export function compareTemplates(
  imported: ImportedTemplate[],
  existing: Pick<Template, keyof TemplateInput | 'id'>[],
): ImportRow[] {
  const contents = new Set(existing.map(contentKey));
  const titles = new Set(existing.map(({ title }) => titleKey(title)));
  const ids = new Set(existing.map(({ id }) => id));
  const seen = new Set<string>();

  return imported.map(({ id, input, notes }) => {
    const row = { input, notes, hasSameTitle: titles.has(titleKey(input.title)) };
    if (contents.has(contentKey(input))) return { ...row, state: 'same' };
    // Two files of one template can't both have its ID.
    const ownId = id !== undefined && !seen.has(id) ? id : undefined;
    if (ownId !== undefined) seen.add(ownId);
    if (ownId !== undefined && ids.has(ownId)) {
      return { ...row, state: 'changed', existingId: ownId };
    }
    return { ...row, state: 'new', id: ownId };
  });
}

/** Never replaces the user's own template by itself. */
export const defaultChoice = ({ state }: ImportRow): Choice =>
  (({ new: 'add', same: 'skip', changed: 'both' }) as const)[state];

export function toImport(rows: ImportRow[], choices: readonly Choice[]): TemplateImport {
  const result: TemplateImport = { add: [], update: [] };
  rows.forEach(({ id, existingId, input }, index) => {
    const choice = choices[index];
    if (choice === 'add') result.add.push({ id, input });
    else if (choice === 'both') result.add.push({ input });
    else if (choice === 'update' && existingId) result.update.push({ id: existingId, input });
  });
  return result;
}
