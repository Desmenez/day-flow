import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useI18n, type Translate } from '@/i18n/use-i18n';

import type { Note } from './file-format';

const describeNote = (note: Note, t: Translate) =>
  note.kind === 'category'
    ? t('import.note.category', { name: note.name })
    : t(`import.note.${note.kind}`);

type ImportNotesProps = { notes: Note[]; hasSameTitle?: boolean; hasPassed?: boolean };

/** What wasn't clear in a file. Nothing if all of it was. */
export function ImportNotes({ notes, hasSameTitle, hasPassed }: ImportNotesProps) {
  const { t } = useI18n();
  const lines = notes.map((note) => describeNote(note, t));
  if (hasSameTitle) lines.push(t('import.note.sameTitle'));
  if (hasPassed) lines.push(t('import.note.passed'));
  if (lines.length === 0) return null;
  return (
    <View className="gap-1">
      {lines.map((line) => (
        <Text key={line} variant="label" tone="danger">
          {line}
        </Text>
      ))}
    </View>
  );
}
