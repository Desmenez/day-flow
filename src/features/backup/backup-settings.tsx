import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { ChoiceDialog } from '@/components/ui/choice-dialog';
import { SwitchRow } from '@/components/ui/switch-row';
import { Text } from '@/components/ui/text';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';
import { toWallTime } from '@/utils/wall-time';

import { folderPath } from './backup-files';
import { changeBackupState, setFolder, useBackupState } from './backup-store';
import { useBackupActions } from './use-backup-actions';
import { useDescribeSaved } from './use-describe-saved';

/** Automatic backup, bringing a copy back, and sending one off this phone. */
export function BackupSettings() {
  const { t } = useI18n();
  const router = useRouter();
  const timeZone = useTimeZone();
  const describeSaved = useDescribeSaved(timeZone);
  const { folder, lastAt, problem, remindsToSend } = useBackupState();
  const { dialog, isBusy, backUpNow, chooseFolder, send } = useBackupActions();
  const [isChanging, setIsChanging] = useState(false);

  return (
    <View className="gap-3">
      <View className="gap-3 rounded-card border border-line bg-surface p-4">
        {folder ? (
          <>
            <View className="gap-1">
              <Text variant="strong">{t('backup.on')}</Text>
              <Text variant="detail">
                {t('backup.folder', { folder: folderPath(folder) ?? t('backup.folder.other') })}
              </Text>
              <Text variant="detail">
                {lastAt === undefined
                  ? t('backup.last.none')
                  : t('backup.last', {
                      moment: describeSaved(toWallTime(new Date(lastAt), timeZone)),
                    })}
              </Text>
            </View>
            {problem ? (
              <Text variant="label" tone="danger" accessibilityLiveRegion="polite">
                {t(`backup.${problem}.body`)}
              </Text>
            ) : null}
            {problem === 'folder' ? (
              <Button
                label={t('backup.chooseFolder')}
                icon="folder-outline"
                disabled={isBusy}
                onPress={chooseFolder}
              />
            ) : (
              <Button
                label={t('backup.now')}
                icon="save-outline"
                variant="secondary"
                disabled={isBusy}
                onPress={backUpNow}
              />
            )}
            <Button
              label={t('backup.change')}
              icon="folder-outline"
              variant="secondary"
              disabled={isBusy}
              onPress={() => setIsChanging(true)}
            />
          </>
        ) : (
          <>
            <View className="gap-1">
              <Text variant="strong">{t('backup.off')}</Text>
              <Text variant="detail">{t('backup.off.body')}</Text>
            </View>
            <Button
              label={t('backup.chooseFolder')}
              icon="folder-outline"
              disabled={isBusy}
              onPress={chooseFolder}
            />
          </>
        )}
        <Button
          label={t('backup.restore')}
          icon="refresh-outline"
          variant="secondary"
          disabled={isBusy}
          onPress={() => router.push('/backups')}
        />
      </View>

      <View className="gap-3 rounded-card border border-line bg-surface p-4">
        <Text variant="detail">{t('backup.send.why')}</Text>
        <Button
          label={t('backup.send')}
          icon="share-social-outline"
          variant="secondary"
          disabled={isBusy}
          onPress={send}
        />
      </View>
      <SwitchRow
        label={t('backup.remind')}
        detail={t('backup.remind.body')}
        isOn={remindsToSend}
        onToggle={() =>
          // The month starts again, so turning it on doesn't show a notice at once.
          changeBackupState({ remindsToSend: !remindsToSend, sendCountedFrom: Date.now() })
        }
      />

      {isChanging ? (
        <ChoiceDialog
          title={t('backup.change')}
          body={t('backup.change.body')}
          choices={[
            { label: t('backup.change.folder'), onPress: chooseFolder },
            { label: t('backup.change.off'), onPress: () => setFolder(undefined) },
          ]}
          onClose={() => setIsChanging(false)}
        />
      ) : null}
      {dialog}
    </View>
  );
}
