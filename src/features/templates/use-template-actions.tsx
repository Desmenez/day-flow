import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Alert } from 'react-native';

import type { Template } from '@/db/repositories/template-repository';
import { templateFile } from '@/features/files/create-files';
import { ExportDialog } from '@/features/files/export-dialog';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';

import { templateRepository } from './template-store';

export type TemplateActions = {
  edit: () => void;
  schedule: () => void;
  toggleFavorite: () => void;
  /** Gives the ID of the copy to `onDuplicated`. */
  duplicate: (onDuplicated?: (id: string) => void) => void;
  remove: () => void;
  share: () => void;
  /** The question that is open, if any. Put it on the screen. */
  dialog: ReactNode;
};

/** What can be done with a template. Nothing happens for one that is gone. */
export function useTemplateActions(
  template: Template | undefined,
  { onDeleted }: { onDeleted?: () => void } = {},
): TemplateActions {
  const { t } = useI18n();
  const router = useRouter();
  const [isExporting, setIsExporting] = useState(false);
  const act = (work: (template: Template) => void) => () => {
    if (template) work(template);
  };

  return {
    edit: act(({ id }) => router.push({ pathname: '/template/[id]/edit', params: { id } })),
    schedule: act(({ id }) => router.push({ pathname: '/template/[id]/schedule', params: { id } })),
    toggleFavorite: act(({ id, isFavorite }) =>
      attempt(t, () => templateRepository.setFavorite(id, !isFavorite)),
    ),
    duplicate: (onDuplicated) =>
      act(({ id, title }) =>
        attempt(t, () => {
          const copyId = templateRepository.duplicate(id, t('template.copyTitle', { title }));
          onDuplicated?.(copyId);
        }),
      )(),
    remove: act(({ id, title }) =>
      Alert.alert(
        t('template.delete.title', { title }),
        t('template.delete.body'),
        [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('template.delete'),
            style: 'destructive',
            onPress: () => {
              if (attempt(t, () => templateRepository.delete(id))) onDeleted?.();
            },
          },
        ],
        { cancelable: true },
      ),
    ),
    share: () => setIsExporting(true),
    dialog:
      template && isExporting ? (
        <ExportDialog
          request={{
            body: t('export.template.body', { title: template.title }),
            markdown: template.markdown,
            createFile: () => templateFile(template),
          }}
          onClose={() => setIsExporting(false)}
        />
      ) : null,
  };
}
