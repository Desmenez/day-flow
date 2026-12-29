import { SwitchRow } from '@/components/ui/switch-row';
import { useDatabaseQuery } from '@/db/use-database-query';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';

import { settingsRepository } from './settings-store';

export function AutoCompleteSwitch() {
  const { t } = useI18n();
  const isOn = useDatabaseQuery(settingsRepository.getCompleteWhenAllChecked);
  return (
    <SwitchRow
      label={t('settings.autoComplete')}
      detail={t('settings.autoComplete.body')}
      isOn={isOn}
      onToggle={() => attempt(t, () => settingsRepository.setCompleteWhenAllChecked(!isOn))}
    />
  );
}
