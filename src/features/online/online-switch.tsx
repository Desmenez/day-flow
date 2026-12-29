import { SwitchRow } from '@/components/ui/switch-row';
import { useI18n } from '@/i18n/use-i18n';
import { createKeptSwitch } from '@/utils/kept-switch';

const wanted = createKeptSwitch('ai-online');
/** Whether the user wants online parts in the plans that an assistant writes. */
export const useWantsOnline = wanted.useIsOn;

export function OnlineSwitch() {
  const { t } = useI18n();
  const isOn = useWantsOnline();
  return (
    <SwitchRow
      label={t('ai.online')}
      detail={t('ai.online.detail')}
      isOn={isOn}
      onToggle={() => wanted.set(!isOn)}
    />
  );
}
