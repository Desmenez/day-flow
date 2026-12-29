import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useDatabaseQuery } from '@/db/use-database-query';
import { useI18n } from '@/i18n/use-i18n';

import { noticeFor } from './backup-state';
import { countSendFromNow, useBackupState } from './backup-store';
import { hasData } from './saved-copy';
import { useBackupActions } from './use-backup-actions';

/** On Today: backups that keep failing, or a month without a copy off this phone. */
export function BackupNotice({ now }: { now: Date }) {
  const { t } = useI18n();
  const notice = noticeFor(useBackupState(), now);
  const isWorthSaving = useDatabaseQuery(hasData);
  const { dialog, isBusy, backUpNow, chooseFolder, send } = useBackupActions();
  if (!notice || !isWorthSaving) return dialog;

  const [action, onPress] = {
    folder: ['backup.chooseFolder', chooseFolder] as const,
    failed: ['backup.tryAgain', backUpNow] as const,
    send: ['backup.send', send] as const,
  }[notice];
  return (
    <View className="mb-6 gap-3 rounded-card border border-line bg-surface p-4">
      <View>
        <Text variant="strong" tone={notice === 'send' ? 'ink' : 'danger'}>
          {t(`backup.notice.${notice}.title`)}
        </Text>
        <Text variant="detail">{t(`backup.notice.${notice}.body`)}</Text>
      </View>
      <Button label={t(action)} variant="secondary" disabled={isBusy} onPress={onPress} />
      {notice === 'send' ? (
        <Button label={t('backup.notNow')} variant="secondary" onPress={countSendFromNow} />
      ) : null}
      {dialog}
    </View>
  );
}
