import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { gradient, stop } from '@/components/ui/gradients';
import { ProgressFill, Pulse, SoftSwap } from '@/components/ui/motion';
import { Text } from '@/components/ui/text';
import { useDatabaseQuery } from '@/db/use-database-query';
import type { Night } from '@/features/calendar/night';
import { splitCover } from '@/features/markdown/photo-text';
import { usePhoto } from '@/features/photos/use-photo';
import { CategoryBadge, filledIcon } from '@/features/templates/category-badge';
import { categoriesOf } from '@/features/templates/category-choice';
import type { LabelledCategory } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';
import { formatWeekday } from '@/utils/format-date';
import { formatDuration } from '@/utils/format-duration';
import { dateOf, timeOf, toWallTime } from '@/utils/wall-time';

import { activityRepository } from './activity-store';
import { isSameTime } from './overlaps';
import { shareOf } from './plan';
import { FoldedRows } from './same-time-box';
import type { Timed } from './same-time';
import { useDescribePlan } from './use-describe-plan';

const minutesFrom = (from: Date, to: Date): number =>
  Math.ceil((to.getTime() - from.getTime()) / 60_000);

type NextActivityProps = {
  /** Without its moments, it is one that the user started. */
  next: Pick<Timed, 'activity'> & Partial<Timed>;
  /** Those that share time with it, in time order. */
  others: readonly Timed[];
  categories: ReadonlyMap<string, LabelledCategory>;
  /** If it passes midnight. */
  night?: Night;
};

/** The activity that is being done, or to do now or next, with its cover photo if it has one. */
export function NextActivity({ next, others, categories, night }: NextActivityProps) {
  const { t, language } = useI18n();
  const router = useRouter();
  const themeColors = useThemeColors();
  const { describePlan, now, timeZone } = useDescribePlan();
  const { activity, moments } = next;
  const { id, title } = activity;
  const category = categories.get(activity.categoryId);
  const isRunning = !moments;
  const isNow = isRunning || now >= moments.start;
  const isEndingLater = night?.side === 'after';
  const minutesUntil = moments ? minutesFrom(now, moments.start) : 0;
  const label = isRunning
    ? t('activity.inProgress')
    : isNow
      ? t('plan.now')
      : t('today.nextIn', { duration: formatDuration(minutesUntil, t) });
  const time = describePlan(activity, isEndingLater)?.time ?? '';
  const [start, end] = moments
    ? [moments.start, moments.end].map((moment) => toWallTime(moment, timeZone))
    : [];
  const { totalItems, checkedItems, startedAt } = activity;
  const started = startedAt
    ? t('activity.startedAt', { time: timeOf(toWallTime(startedAt, timeZone)) })
    : '';
  const mainTime = isRunning
    ? totalItems > 0
      ? t('activity.progress', { checked: checkedItems, total: totalItems })
      : started
    : isNow
      ? t('plan.left', { duration: formatDuration(minutesFrom(now, moments.end), t) })
      : time;
  const smallText = isRunning ? totalItems > 0 && started : isEndingLater && night.text;
  // Lists don't read the texts of activities, and the cover is in the text.
  const markdown = useDatabaseQuery(useCallback(() => activityRepository.get(id)?.markdown, [id]));
  const cover = useMemo(() => splitCover(markdown ?? '').cover, [markdown]);
  const photo = usePhoto(cover);

  const tone = photo ? 'on-shade' : 'on-next';
  const icon = filledIcon(activity.icon ?? category?.icon);
  // The words beside them need the room.
  const otherIds = categoriesOf(activity).slice(1, 4);
  const open = (activityId: string) =>
    router.push({ pathname: '/activity/[id]', params: { id: activityId } });
  const begin = () => {
    if (isRunning) {
      open(id);
      return;
    }
    if (attempt(t, () => activityRepository.startPlanned(id))) {
      router.push({ pathname: '/activity/[id]', params: { id, started: '1' } });
    }
  };

  return (
    <View
      className={`mx-4 my-2 rounded-[32px] ${photo ? 'bg-shade' : 'bg-next'}`}
      style={{ boxShadow: `0 10px 32px ${stop(themeColors['next-end'], 0.3, 0).split(' ')[0]}` }}
    >
      <View
        className="overflow-hidden rounded-[32px]"
        style={
          photo
            ? undefined
            : gradient(
                `linear-gradient(135deg, ${stop(themeColors.next, 1, 0)}, ${stop(themeColors['next-end'], 1, 100)})`,
              )
        }
      >
        {photo ? (
          <>
            <Image source={photo.uri} contentFit="cover" style={StyleSheet.absoluteFill} />
            {/* Dark enough below for white words on any photo. */}
            <View
              className="absolute inset-0"
              style={gradient(
                `linear-gradient(to bottom, ${stop(themeColors.shade, 0.2, 0)}, ${stop(themeColors.shade, 0, 25)}, ${stop(themeColors.shade, 0.8, 58)}, ${stop(themeColors.shade, 0.95, 100)})`,
              )}
            />
          </>
        ) : null}
        {/* Behind the words, so that a screen reader can also reach Start. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[
            `${label}: ${title}`,
            !isRunning && time,
            isNow && mainTime,
            smallText,
          ]
            .filter(Boolean)
            .join(', ')}
          onPress={() => open(id)}
          className="absolute inset-0 active:bg-scrim/15"
        />
        <View
          pointerEvents="box-none"
          className={`justify-between gap-1 p-4 pl-5 ${photo ? 'min-h-[284px]' : ''}`}
        >
          <View
            pointerEvents="none"
            importantForAccessibility="no-hide-descendants"
            className="flex-row items-center justify-between"
          >
            <SoftSwap key={isRunning ? 'running' : isNow ? 'now' : 'next'}>
              <View
                className={`flex-row items-center gap-2 ${photo ? '-ml-1 min-w-[76px] rounded-full bg-shade/75 px-4 py-1' : ''}`}
              >
                {isNow ? (
                  <View className="mx-1 h-2.5 w-2.5">
                    <Pulse color={themeColors[tone]} scale={2.6} />
                    <View
                      className={`h-2.5 w-2.5 rounded-full ${photo ? 'bg-on-shade' : 'bg-on-next'}`}
                    />
                  </View>
                ) : null}
                <Text variant="strong" tone={tone} className="shrink grow text-center">
                  {label}
                </Text>
              </View>
            </SoftSwap>
            <View className="flex-row items-center gap-1.5">
              {otherIds.map((otherId) => (
                <View
                  key={otherId}
                  className={`h-8 w-8 items-center justify-center rounded-full ${photo ? 'bg-shade/75' : 'bg-on-next/15'}`}
                >
                  <Ionicons
                    name={filledIcon(categories.get(otherId)?.icon)}
                    size={16}
                    color={themeColors[tone]}
                  />
                </View>
              ))}
              <View
                className={`h-11 w-11 items-center justify-center rounded-full ${photo ? 'bg-shade/75' : 'bg-on-next/15'}`}
              >
                <Ionicons name={icon} size={24} color={themeColors[tone]} />
              </View>
            </View>
          </View>
          <View pointerEvents="box-none" className="gap-2">
            <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
              <Text variant="heading" tone={tone} numberOfLines={3}>
                {title}
              </Text>
            </View>
            {isRunning && totalItems > 0 ? (
              <View
                pointerEvents="none"
                importantForAccessibility="no-hide-descendants"
                className={`h-1.5 overflow-hidden rounded-full ${photo ? 'bg-on-shade/30' : 'bg-on-next/20'}`}
              >
                <ProgressFill share={checkedItems / totalItems} color={themeColors[tone]} />
              </View>
            ) : null}
            {moments && isNow && start && end ? (
              // How much of its time has passed.
              <View
                pointerEvents="none"
                importantForAccessibility="no-hide-descendants"
                className="flex-row items-center gap-2.5"
              >
                <Text variant="label" tone={tone}>
                  {night?.side === 'before'
                    ? `${formatWeekday(dateOf(start), language)} ${timeOf(start)}`
                    : timeOf(start)}
                </Text>
                <View
                  className={`h-1.5 min-w-8 flex-1 overflow-hidden rounded-full ${photo ? 'bg-on-shade/30' : 'bg-on-next/20'}`}
                >
                  <ProgressFill share={shareOf(moments, now)} color={themeColors[tone]} />
                </View>
                <Text variant="label" tone={tone}>
                  {timeOf(end)}
                </Text>
              </View>
            ) : null}
            {/* With large text, Start moves below the time. */}
            <View
              pointerEvents="box-none"
              className="flex-row flex-wrap items-center justify-between gap-x-3 gap-y-2"
            >
              <View
                pointerEvents="none"
                importantForAccessibility="no-hide-descendants"
                className="grow basis-[130px]"
              >
                <Text variant="title" tone={tone}>
                  {mainTime}
                </Text>
                {smallText ? (
                  <View className="flex-row items-center gap-1.5">
                    {isRunning ? null : (
                      <Ionicons name="moon" size={14} color={themeColors[tone]} />
                    )}
                    <Text variant="label" tone={tone} className="shrink">
                      {smallText}
                    </Text>
                  </View>
                ) : null}
              </View>
              <View className="min-w-[132px] grow-0">
                <Button
                  label={t(isRunning ? 'activity.continue' : 'activity.start')}
                  accessibilityLabel={`${t(isRunning ? 'activity.continue' : 'activity.start')}: ${title}`}
                  icon="play"
                  variant={photo ? 'shade' : 'next'}
                  onPress={begin}
                />
              </View>
            </View>
            {others.length > 0 ? (
              <View
                className={`-mx-1.5 mt-1 overflow-hidden rounded-[22px] ${photo ? 'bg-on-shade/15' : 'bg-scrim/10'}`}
              >
                <FoldedRows
                  entries={others}
                  shown={1}
                  categories={categories}
                  tone={tone}
                  renderRow={(other) => (
                    <OtherRow
                      key={other.activity.id}
                      other={other}
                      isSameTime={moments !== undefined && isSameTime(moments, other.moments)}
                      category={categories.get(other.activity.categoryId)}
                      tone={tone}
                      onPress={() => open(other.activity.id)}
                    />
                  )}
                />
              </View>
            ) : null}
          </View>
        </View>
      </View>
    </View>
  );
}

type OtherRowProps = {
  other: Timed;
  /** Not if it only overlaps one of the others. */
  isSameTime: boolean;
  category?: LabelledCategory;
  tone: 'on-next' | 'on-shade';
  onPress: () => void;
};

/** An activity at the same time as the one on the card. */
function OtherRow({ other, isSameTime, category, tone, onPress }: OtherRowProps) {
  const { t } = useI18n();
  const themeColors = useThemeColors();
  const { describePlan, timeZone } = useDescribePlan();
  const { activity, moments } = other;
  const text = isSameTime
    ? t('today.alsoAt', { time: timeOf(toWallTime(moments.start, timeZone)) })
    : (describePlan(activity)?.time ?? '');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${activity.title}, ${text}`}
      onPress={onPress}
      className="min-h-touch flex-row items-center gap-3 px-3 py-2 active:opacity-60"
    >
      <CategoryBadge
        icon={activity.icon ?? category?.icon}
        color={activity.color ?? category?.color}
        size="small"
      />
      <View className="flex-1">
        <Text variant="label" tone={tone}>
          {text}
        </Text>
        <Text variant="strong" tone={tone} numberOfLines={2}>
          {activity.title}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={themeColors[tone]} accessible={false} />
    </Pressable>
  );
}
