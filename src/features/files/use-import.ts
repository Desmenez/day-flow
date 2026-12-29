import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import { templateRepository } from '@/features/templates/template-store';
import { findCategoryId } from '@/features/templates/use-categories';
import { useI18n } from '@/i18n/use-i18n';

import { compareTemplates } from './compare-templates';
import { pickSources } from './file-transfer';
import { setPendingActivity, setPendingTemplates } from './pending-import';
import { readSources, type Source } from './read-sources';

/** Reads files and opens the screen where the user checks them. Saves nothing itself. */
export function useOpenImport() {
  const { t } = useI18n();
  const router = useRouter();

  return useCallback(
    (sources: Source[]) => {
      if (sources.length === 0) return;
      const categories = templateRepository.listCategories();
      const { templates, activity, ...rest } = readSources(sources, (name) =>
        findCategoryId(categories, name),
      );
      if (activity) {
        setPendingActivity(activity);
        router.push('/import/activity');
        return;
      }
      const { problems, activitiesLeft, othersLeft } = rest;
      const [problem] = problems;
      if (problem && sources.length === 1 && templates.length === 0 && problems.length === 1) {
        Alert.alert(
          problem.name || t('import.sharedText'),
          `${t(`import.problem.${problem.problem}`)} ${t('import.nothingChanged')}`,
        );
        return;
      }
      const rows = compareTemplates(templates, templateRepository.listWithText());
      setPendingTemplates({ rows, ...rest });
      const isOnlyOne = rows.length === 1 && problems.length + activitiesLeft + othersLeft === 0;
      // One new template opens in the editor, like a pasted answer.
      if (isOnlyOne && rows[0]?.state === 'new') {
        router.push({ pathname: '/template/new', params: { imported: '1' } });
      } else router.push('/import');
    },
    [router, t],
  );
}

/** Lets the user choose files to import. */
export function useImportFiles() {
  const { t } = useI18n();
  const openImport = useOpenImport();
  const [isBusy, setIsBusy] = useState(false);

  const importFiles = async () => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      openImport((await pickSources()) ?? []);
    } catch (error) {
      console.error('Reading files failed', error);
      Alert.alert(t('common.failed.title'), t('import.failed'));
    } finally {
      setIsBusy(false);
    }
  };
  return importFiles;
}
