import { useState } from 'react';
import { Alert } from 'react-native';

import { ChoiceDialog } from '@/components/ui/choice-dialog';
import { IconButton } from '@/components/ui/icon-button';
import type { TemplateFilter } from '@/db/repositories/template-repository';
import { templateRepository } from '@/features/templates/template-store';
import { useI18n } from '@/i18n/use-i18n';

import { templatesZip } from './create-files';
import { ExportDialog, type ExportRequest } from './export-dialog';
import { useImportFiles } from './use-import';
import { MAX_ZIP_FILES } from './zip';

/** Import and export for the whole Library, or for what its filters show. */
export function LibraryMenu({ filter }: { filter: TemplateFilter }) {
  const { t } = useI18n();
  const importFiles = useImportFiles();
  const [counts, setCounts] = useState<{ total: number; shown: number }>();
  const [request, setRequest] = useState<ExportRequest>();

  const open = () =>
    setCounts({
      total: templateRepository.count(),
      shown: templateRepository.list(filter).length,
    });
  const exportTemplates = (count: number, chosen?: TemplateFilter) => {
    // Dayflow wouldn't import it again.
    if (count > MAX_ZIP_FILES) {
      Alert.alert(t('export.tooMany.title'), t('export.tooMany.body', { max: MAX_ZIP_FILES }));
      return;
    }
    setRequest({
      body: t('export.zip.body', { count }),
      createFile: () => templatesZip(templateRepository.listWithText(chosen), new Date()),
    });
  };

  return (
    <>
      <IconButton variant="round" icon="swap-vertical" label={t('files.menu')} onPress={open} />
      {counts ? (
        <ChoiceDialog
          title={t('files.menu')}
          body={t('files.menu.body')}
          choices={[
            {
              label: t('files.import'),
              detail: t('files.import.detail'),
              onPress: () => void importFiles(),
            },
            {
              label: t('files.exportAll'),
              detail: t('files.count', { count: counts.total }),
              onPress: () => exportTemplates(counts.total),
            },
            ...(counts.shown > 0 && counts.shown < counts.total
              ? [
                  {
                    label: t('files.exportShown'),
                    detail: t('files.count', { count: counts.shown }),
                    onPress: () => exportTemplates(counts.shown, filter),
                  },
                ]
              : []),
          ]}
          onClose={() => setCounts(undefined)}
        />
      ) : null}
      {request ? <ExportDialog request={request} onClose={() => setRequest(undefined)} /> : null}
    </>
  );
}
