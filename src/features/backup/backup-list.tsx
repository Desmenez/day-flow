import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { CopyProblem, CopySummary } from '@/db/database-copy';
import { pickFile } from '@/features/files/file-transfer';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';

import { listAllCopies, useBackupState, type SavedCopy } from './backup-store';
import { currentSummary, hasData, openCopy, replaceWithCopy, type OpenedCopy } from './saved-copy';
import { useBackupActions } from './use-backup-actions';
import { useDescribeSaved } from './use-describe-saved';

type Content = CopySummary | CopyProblem;
type Listed = ReturnType<typeof listAllCopies>;

/** Lets the screen draw and answer to taps between two copies. */
const pause = () => new Promise((resolve) => setTimeout(resolve, 0));

async function readContent(copy: SavedCopy): Promise<Content> {
  try {
    const opened = await openCopy(await copy.read());
    if ('problem' in opened) return opened.problem;
    opened.database.closeSync();
    return opened.summary;
  } catch (error) {
    console.error('A copy could not be read', error);
    return 'damaged';
  }
}

/** Every copy that can be restored, with what is in it. */
export function BackupList() {
  const { t } = useI18n();
  const timeZone = useTimeZone();
  const describeSaved = useDescribeSaved(timeZone);
  const { folder } = useBackupState();
  const { dialog, isBusy: isChoosing, chooseFolder } = useBackupActions();
  const [listed, setListed] = useState<Listed>();
  const [contents, setContents] = useState<ReadonlyMap<string, Content>>(new Map());
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    let isOpen = true;
    const load = async () => {
      await pause();
      const found = listAllCopies(timeZone);
      if (!isOpen) return;
      setListed(found);
      for (const copy of found.copies) {
        await pause();
        if (!isOpen) return;
        const content = await readContent(copy);
        setContents((known) => new Map(known).set(copy.id, content));
      }
    };
    void load();
    return () => {
      isOpen = false;
    };
  }, [folder, timeZone]);

  const run = async (work: () => Promise<void>) => {
    setIsBusy(true);
    try {
      await work();
    } catch (error) {
      console.error('Restoring failed', error);
      Alert.alert(t('common.failed.title'), t('data.use.failed'));
    } finally {
      setIsBusy(false);
    }
  };

  const confirm = (copy: OpenedCopy) =>
    Alert.alert(
      t('data.replace.title'),
      [
        t('data.replace.body', {
          inCopy: t('data.summary', copy.summary),
          inApp: t('data.summary', currentSummary()),
        }),
        ...(hasData() ? [t('data.replace.kept')] : []),
      ].join('\n\n'),
      [
        { text: t('common.cancel'), style: 'cancel', onPress: () => copy.database.closeSync() },
        {
          text: t('data.replace.confirm'),
          style: 'destructive',
          onPress: () => void run(() => replaceWithCopy(copy)),
        },
      ],
    );

  const open = async (bytes: Uint8Array) => {
    const copy = await openCopy(bytes);
    if ('problem' in copy) {
      Alert.alert(t('data.problem.title'), t(`data.problem.${copy.problem}`));
    } else confirm(copy);
  };
  const chooseFile = async () => {
    const file = await pickFile();
    if (file) await open(await file.bytes());
  };

  const describeContent = (content: Content | undefined) => {
    if (content === undefined) return t('backups.reading');
    return typeof content === 'string'
      ? t(`backups.problem.${content}`)
      : t('data.summary', content);
  };

  const isWaiting = isBusy || isChoosing;
  return (
    <View className="flex-1">
      <FlatList
        data={listed?.copies ?? []}
        keyExtractor={({ id }) => id}
        contentContainerClassName="gap-3 px-gutter pb-8 pt-4"
        ListHeaderComponent={
          <View className="gap-3 pb-2">
            <Text tone="muted">{t('backups.body')}</Text>
            <Button
              label={t('backups.chooseFile')}
              icon="document-outline"
              variant="secondary"
              disabled={isWaiting}
              onPress={() => void run(chooseFile)}
            />
            {folder && !listed?.isFolderLost ? null : (
              <Button
                label={t('backup.chooseFolder')}
                icon="folder-outline"
                variant="secondary"
                disabled={isWaiting}
                onPress={chooseFolder}
              />
            )}
            {listed?.isFolderLost ? <Text tone="danger">{t('backup.folder.body')}</Text> : null}
          </View>
        }
        ListEmptyComponent={listed ? <Text tone="muted">{t('backups.empty')}</Text> : <Loading />}
        renderItem={({ item }) => {
          const content = contents.get(item.id);
          const title = describeSaved(item.savedAt);
          const kind = t(`backups.kind.${item.kind}`);
          const detail = describeContent(content);
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: isWaiting }}
              accessibilityLabel={[title, kind, detail].join('. ')}
              disabled={isWaiting}
              onPress={() => void run(async () => open(await item.read()))}
              className={`min-h-touch gap-1 rounded-card border border-line bg-surface px-4 py-3 active:opacity-60 ${
                isWaiting ? 'opacity-40' : ''
              }`}
            >
              <Text variant="strong">{title}</Text>
              <Text variant="detail">{kind}</Text>
              <Text variant="detail" tone={typeof content === 'string' ? 'danger' : 'muted'}>
                {detail}
              </Text>
            </Pressable>
          );
        }}
      />
      {dialog}
    </View>
  );
}

function Loading() {
  const themeColors = useThemeColors();
  return <ActivityIndicator color={themeColors.accent} />;
}
