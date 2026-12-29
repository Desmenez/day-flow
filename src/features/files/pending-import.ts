import type { ImportRow } from './compare-templates';
import type { ImportedActivity } from './file-format';
import type { ReadResult } from './read-sources';

export type PendingImport = Omit<ReadResult, 'templates' | 'activity'> & { rows: ImportRow[] };

/**
 * What was read from files, for the screen that opens next. Too big for a route, and nothing
 * is lost if the app closes, because the files are still there.
 */
let templates: PendingImport | undefined;
let activity: ImportedActivity | undefined;

export const setPendingTemplates = (value: PendingImport) => void (templates = value);
export const setPendingActivity = (value: ImportedActivity) => void (activity = value);
export const getPendingTemplates = () => templates;
export const getPendingActivity = () => activity;
