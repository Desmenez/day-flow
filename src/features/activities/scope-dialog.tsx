import { ChoiceDialog } from '@/components/ui/choice-dialog';
import type { Activity } from '@/db/repositories/activity-repository';
import { useI18n } from '@/i18n/use-i18n';

import { activityRepository } from './activity-store';
import type { ScopeChoice } from './repeats';

type ScopeDialogProps = {
  activity: Activity;
  choices: ScopeChoice[];
  onChoose: (choice: ScopeChoice) => void;
  onClose: () => void;
};

/** Asks which dates of a repeat to delete. That happens right after this. */
export function ScopeDialog({ activity, choices, onChoose, onClose }: ScopeDialogProps) {
  const { t } = useI18n();
  const { seriesId, occurrenceDate, status, hasRow, title } = activity;

  /** Says what happens to other dates that the user changed separately. */
  const describe = ({ scope, from }: ScopeChoice) => {
    if (scope === 'one' || !seriesId) return undefined;
    const isCounted =
      hasRow && status === 'planned' && occurrenceDate !== null && occurrenceDate >= from;
    const count = activityRepository.countChanged(seriesId, from) - (isCounted ? 1 : 0);
    return count > 0 ? t('repeat.delete.separate', { count }) : undefined;
  };

  return (
    <ChoiceDialog
      title={t('repeat.delete.title')}
      body={t('repeat.delete.body', { title })}
      isDestructive
      choices={choices.map((choice) => ({
        label: t(`repeat.scope.${choice.scope}`),
        detail: describe(choice),
        onPress: () => onChoose(choice),
      }))}
      onClose={onClose}
    />
  );
}
