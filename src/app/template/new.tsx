import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { ImportNotes } from '@/features/files/import-notes';
import { getPendingTemplates } from '@/features/files/pending-import';
import { TemplateEditor } from '@/features/templates/template-editor';

/** Writes a template, or checks a single one from a file. */
export default function NewTemplateScreen() {
  const params = useLocalSearchParams<{ imported?: '1' }>();
  // Read once: another file could arrive while this is open.
  const [row] = useState(() => (params.imported ? getPendingTemplates()?.rows[0] : undefined));
  if (!row) return <TemplateEditor />;
  return (
    <TemplateEditor
      imported={{
        id: row.id,
        input: row.input,
        notes: <ImportNotes notes={row.notes} hasSameTitle={row.hasSameTitle} />,
      }}
    />
  );
}
