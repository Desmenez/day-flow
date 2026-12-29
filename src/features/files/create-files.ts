import { strToU8 } from 'fflate';

import type { Activity } from '@/db/repositories/activity-repository';
import type { Repeat } from '@/db/repositories/occurrences';
import type { Template } from '@/db/repositories/template-repository';

import { writeActivity, writeTemplate } from './file-format';
import { fileMoment, fileNameFor, uniqueFileNames } from './file-names';
import type { OutgoingFile } from './file-transfer';
import { writeZip } from './zip';

const MARKDOWN = 'text/markdown';

export const templateFile = (template: Template): OutgoingFile => ({
  name: `${fileNameFor(template.title)}.md`,
  bytes: strToU8(writeTemplate(template)),
  mimeType: MARKDOWN,
});

export const activityFile = (
  activity: Activity,
  checked: readonly boolean[],
  repeat: Repeat | null,
): OutgoingFile => ({
  name: `${fileNameFor(activity.title)}.md`,
  bytes: strToU8(writeActivity(activity, checked, repeat)),
  mimeType: MARKDOWN,
});

export function templatesZip(templates: Template[], now: Date): OutgoingFile {
  const names = uniqueFileNames(templates.map(({ title }) => title));
  const files = templates.map((template, index) => ({
    name: names[index] ?? `${index}.md`,
    text: writeTemplate(template),
  }));
  return {
    name: `dayflow-templates-${fileMoment(now)}.zip`,
    bytes: writeZip(files),
    mimeType: 'application/zip',
  };
}
