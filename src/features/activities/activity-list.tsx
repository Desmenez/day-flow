import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { gradient, stop } from '@/components/ui/gradients';
import { Text } from '@/components/ui/text';
import type { ActivitySummary } from '@/db/repositories/activity-repository';
import type { Night } from '@/features/calendar/night';
import { categoryColor, CategoryBadge } from '@/features/templates/category-badge';
import { OtherCategories } from '@/features/templates/other-categories';
import type { LabelledCategory } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import { SlideRow, type SlideActions, type SlideState } from './slide-row';

export type RowDetail = {
  text: string;
  tone?: ComponentProps<typeof Text>['tone'];
  icon?: ComponentProps<typeof Ionicons>['name'];
  /** For activities that need no more attention. */
  isFaded?: boolean;
  /** For what was missed or skipped: only the outline of its badge. */
  isHollow?: boolean;
  /** Started and not finished yet. */
  isRunning?: boolean;
  /** For one that passes midnight: what happens on the other day. */
  night?: Night;
};

/** The line that connects the rows in it. */
export function Timeline({ children }: { children: ReactNode }) {
  return (
    <View>
      {/* Behind the middle of the badges: half of 52, and half of the line itself. */}
      <View className="absolute bottom-5 left-gutter top-5 ml-[24.5px] w-[3px] bg-line" />
      {children}
    </View>
  );
}

type ActivityRowProps = {
  activity: ActivitySummary;
  category?: LabelledCategory;
  detail: RowDetail;
  /** What the row is on. */
  on?: 'canvas' | 'surface';
  /** Instead of opening the activity. */
  onPress?: () => void;
  /** Lets the row be slid to complete or skip the activity. */
  slide?: SlideActions;
};

export function ActivityRow({ slide, ...row }: ActivityRowProps) {
  if (!slide) return <RowContent {...row} />;
  return (
    <SlideRow {...slide} on={row.on ?? 'canvas'}>
      {(state) => <RowContent {...row} slide={slide} {...state} />}
    </SlideRow>
  );
}

function RowContent({
  activity,
  category,
  detail,
  on = 'canvas',
  onPress,
  slide,
  isSliding = false,
  chosen,
}: ActivityRowProps & Partial<SlideState>) {
  const { t } = useI18n();
  const router = useRouter();
  const themeColors = useThemeColors();
  const { night } = detail;
  const fill = chosen
    ? themeColors['on-accent']
    : categoryColor(activity.color ?? category?.color, themeColors);
  const ground = isSliding ? '' : on === 'canvas' ? 'bg-canvas' : 'bg-surface';
  const tail = (
    // Covers the line of the day, and disappears towards the other day.
    <View
      className={`w-2.5 self-center ${ground} ${night?.side === 'before' ? '-mt-[7px] h-6' : '-mb-[7px] min-h-6 flex-1 rounded-b-full'}`}
      style={gradient(
        `linear-gradient(to ${night?.side === 'before' ? 'top' : 'bottom'}, ${stop(fill, 1, 0)}, ${stop(fill, 0.1, 100)})`,
      )}
    />
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[activity.title, detail.text, night?.text].filter(Boolean).join(', ')}
      accessibilityActions={
        slide && [
          ...(slide.onDone ? [{ name: 'done', label: t('today.slide.done') }] : []),
          { name: 'skip', label: t('activity.skip') },
        ]
      }
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === 'done') slide?.onDone?.();
        if (nativeEvent.actionName === 'skip') slide?.onSkip();
      }}
      onPress={
        onPress ?? (() => router.push({ pathname: '/activity/[id]', params: { id: activity.id } }))
      }
      className="flex-row items-center gap-4 px-gutter py-[7px] active:opacity-60"
    >
      {/* The badge gives the row its height, so nothing around it may stretch it. */}
      <View className={`self-stretch ${night ? '' : 'justify-center'}`}>
        {night?.side === 'before' ? tail : null}
        <View>
          <CategoryBadge
            icon={activity.icon ?? category?.icon}
            color={activity.color ?? category?.color}
            isHollow={detail.isHollow}
            isRunning={detail.isRunning && !isSliding}
            on={chosen && (chosen === 'done' ? 'accent' : 'notice')}
          />
        </View>
        {night?.side === 'after' ? tail : null}
      </View>
      <View className="flex-1">
        <View className="flex-row items-center gap-1">
          {detail.icon ? (
            <Ionicons
              name={detail.icon}
              size={16}
              color={
                themeColors[
                  chosen ? 'on-accent' : detail.tone === 'danger' ? 'danger' : 'ink-muted'
                ]
              }
              accessible={false}
            />
          ) : null}
          <Text variant="label" tone={chosen ? 'on-accent' : detail.tone} className="flex-1">
            {detail.text}
          </Text>
        </View>
        <Text
          variant="strong"
          tone={chosen ? 'on-accent' : detail.isFaded ? 'muted' : 'ink'}
          numberOfLines={2}
        >
          {activity.title}
        </Text>
        {night ? (
          <View
            className="mt-1 flex-row items-center gap-1.5 self-start rounded-full px-2.5 py-0.5"
            style={{ backgroundColor: `${fill}33` }}
          >
            <Ionicons
              name={night.side === 'after' ? 'moon' : 'arrow-up'}
              size={14}
              color={fill}
              accessible={false}
            />
            <Text variant="label" tone={chosen ? 'on-accent' : 'ink'} className="shrink">
              {night.text}
            </Text>
          </View>
        ) : null}
      </View>
      {isSliding ? null : <OtherCategories choice={activity} />}
    </Pressable>
  );
}
