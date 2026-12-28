import { DateTimePicker } from '@expo/ui/community/datetime-picker';

import { useI18n } from '@/i18n/use-i18n';

type DateTimeDialogProps = {
  /** A date such as "2026-12-29", or a time such as "18:00". */
  mode: 'date' | 'time';
  value: string;
  /** The first date that can be picked. */
  minimum?: string;
  onPick: (value: string) => void;
  onClose: () => void;
};

/**
 * The phone's own date or time dialog, open while it is on screen. It uses the
 * phone's colours: with our accent, the selected number was hard to read.
 */
export function DateTimeDialog({ mode, value, minimum, onPick, onClose }: DateTimeDialogProps) {
  const { t } = useI18n();
  return (
    <DateTimePicker
      mode={mode}
      value={mode === 'date' ? dateAtNoon(value) : timeOnAnyDay(value)}
      minimumDate={minimum ? dateAtNoon(minimum) : undefined}
      is24Hour
      positiveButton={{ label: t('plan.ok') }}
      negativeButton={{ label: t('common.cancel') }}
      onValueChange={(_event, picked) => {
        onPick(mode === 'date' ? toDate(picked) : toTime(picked));
        onClose();
      }}
      onDismiss={onClose}
    />
  );
}

const numbers = (text: string) => text.split(/[-:]/).map(Number);
const pad = (value: number) => String(value).padStart(2, '0');

// The dialog works with moments in the phone's time zone. Noon, and a day on which
// clocks don't change, make sure that every date and time exists.
function dateAtNoon(date: string): Date {
  const [year = 0, month = 1, day = 1] = numbers(date);
  return new Date(year, month - 1, day, 12);
}

function timeOnAnyDay(time: string): Date {
  const [hour, minute] = numbers(time);
  return new Date(2026, 0, 15, hour, minute);
}

const toDate = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const toTime = (date: Date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;
