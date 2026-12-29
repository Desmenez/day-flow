import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import type { TranslationKey } from '@/i18n/en';
import { useI18n } from '@/i18n/use-i18n';

import { countDone, RECENT_DATES, type DateResult, type PastDate } from './routines';

/** How each result looks everywhere. The shapes differ too, not only the colours. */
export const RESULTS = {
  done: { icon: 'checkmark-circle', color: 'accent', label: 'calendar.completed' },
  skipped: { icon: 'play-skip-forward-circle', color: 'ink-muted', label: 'calendar.skipped' },
  missed: { icon: 'close-circle-outline', color: 'ink-muted', label: 'calendar.missed' },
} as const satisfies Record<
  DateResult,
  { icon: keyof typeof Ionicons.glyphMap; color: string; label: TranslationKey }
>;

/** For example "Done 9 of the last 12". */
export function useDescribeResults() {
  const { t } = useI18n();
  return (past: PastDate[]) => {
    const recent = past.slice(0, RECENT_DATES);
    const [done, total] = [countDone(recent), recent.length];
    if (total === 0) return t('routines.none');
    return t(total === RECENT_DATES ? 'routines.recent' : 'routines.all', { done, total });
  };
}

/** The latest dates of a routine as symbols, oldest first, and how many were done. */
export function DateResults({ past }: { past: PastDate[] }) {
  const describe = useDescribeResults();
  const themeColors = useThemeColors();
  const recent = past.slice(0, RECENT_DATES);
  if (recent.length === 0) return <Text variant="detail">{describe(past)}</Text>;
  return (
    <View className="gap-1">
      {/* The line below says the same in words. */}
      <View
        className="flex-row flex-wrap gap-1"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {[...recent].reverse().map(({ activity, result }) => (
          <Ionicons
            key={activity.id}
            name={RESULTS[result].icon}
            size={18}
            color={themeColors[RESULTS[result].color]}
          />
        ))}
      </View>
      <Text variant="label">{describe(past)}</Text>
    </View>
  );
}
