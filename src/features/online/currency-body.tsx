import { useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { useI18n } from '@/i18n/use-i18n';
import { formatYearDay } from '@/utils/format-date';

import { convert, formatMoney } from './money';
import type { Rate } from './services';

type CurrencyBodyProps = { amount: number; from: string; to: string; rate: Rate };

/** Calculates with the amount in the plan, or another one that the user types. */
export function CurrencyBody({ amount, from, to, rate }: CurrencyBodyProps) {
  const { t, language } = useI18n();
  const [written, setWritten] = useState(String(amount));
  const result = convert(written, rate.rate);
  const [, month, day] = rate.date.split('-').map(Number);
  const one = `1 ${from} = ${formatMoney(rate.rate)} ${to}`;
  return (
    <View className="gap-3 px-4 pt-4">
      <TextField
        label={from}
        value={written}
        onChangeText={setWritten}
        keyboardType="decimal-pad"
        maxLength={15}
        selectTextOnFocus
      />
      <Text variant="heading" accessibilityLiveRegion="polite">
        = {result === undefined ? '–' : formatMoney(result)} {to}
      </Text>
      <Text variant="detail">
        {month && day
          ? t('online.rate', { rate: one, date: formatYearDay(month, day, language) })
          : one}
      </Text>
    </View>
  );
}
