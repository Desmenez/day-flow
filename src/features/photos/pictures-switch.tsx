import { SwitchRow } from '@/components/ui/switch-row';
import { useI18n } from '@/i18n/use-i18n';

import { setWantsPictures, useWantsPictures } from './picture-store';

/** Whether an assistant's plans get pictures, and who makes them. */
export function PicturesSwitch() {
  const { t } = useI18n();
  const isOn = useWantsPictures();
  return (
    <SwitchRow
      label={t('ai.pictures')}
      detail={t('ai.pictures.detail')}
      isOn={isOn}
      onToggle={() => setWantsPictures(!isOn)}
    />
  );
}
