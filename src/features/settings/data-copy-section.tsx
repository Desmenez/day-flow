import { useState } from 'react';
import { Alert, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useI18n } from '@/i18n/use-i18n';

import { currentSummary, openCopy, replaceWithCopy, saveCopy, type OpenedCopy } from './data-copy';

/** Saves all of the user's data to a file, and brings it back. */
export function DataCopySection() {
  const { t } = useI18n();
  const [isBusy, setIsBusy] = useState(false);

  const run = async (work: () => Promise<void>, failedBody: string) => {
    setIsBusy(true);
    try {
      await work();
    } catch (error) {
      console.error('Copying data failed', error);
      Alert.alert(t('common.failed.title'), failedBody);
    } finally {
      setIsBusy(false);
    }
  };

  const save = () =>
    run(async () => {
      const name = await saveCopy();
      if (name) Alert.alert(t('data.saved.title'), t('data.saved.body', { name }));
    }, t('data.save.failed'));

  const replace = (copy: OpenedCopy) => run(() => replaceWithCopy(copy), t('data.use.failed'));

  const use = () =>
    run(async () => {
      const copy = await openCopy();
      if (!copy) return;
      if ('problem' in copy) {
        Alert.alert(t('data.problem.title'), t(`data.problem.${copy.problem}`));
        return;
      }
      const inCopy = t('data.summary', copy.summary);
      const inApp = t('data.summary', currentSummary());
      Alert.alert(t('data.replace.title'), t('data.replace.body', { inCopy, inApp }), [
        {
          text: t('common.cancel'),
          style: 'cancel',
          onPress: () => copy.database.closeSync(),
        },
        {
          text: t('data.replace.confirm'),
          style: 'destructive',
          onPress: () => void replace(copy),
        },
      ]);
    }, t('data.use.failed'));

  return (
    <View className="gap-3 rounded-card border border-line bg-surface p-4">
      <Text variant="detail">{t('data.body')}</Text>
      <Button
        label={t('data.save')}
        icon="download-outline"
        variant="secondary"
        disabled={isBusy}
        onPress={() => void save()}
      />
      <Button
        label={t('data.use')}
        icon="folder-open-outline"
        variant="secondary"
        disabled={isBusy}
        onPress={() => void use()}
      />
    </View>
  );
}
