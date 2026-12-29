import { SwitchRow } from '@/components/ui/switch-row';
import { useI18n } from '@/i18n/use-i18n';
import { createKeptSwitch } from '@/utils/kept-switch';

const wanted = createKeptSwitch('ai-mini-apps');
/** Whether the user wants mini apps in the plans that an assistant writes. */
export const useWantsMiniApps = wanted.useIsOn;

export function MiniAppsSwitch() {
  const { t } = useI18n();
  const isOn = useWantsMiniApps();
  return (
    <SwitchRow
      label={t('ai.miniApps')}
      detail={t('ai.miniApps.detail')}
      isOn={isOn}
      onToggle={() => wanted.set(!isOn)}
    />
  );
}
