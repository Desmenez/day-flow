import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import { Appear, Glide } from '@/components/ui/motion';
import { Text } from '@/components/ui/text';
import type { ActivitySummary } from '@/db/repositories/activity-repository';
import {
  ActivityList,
  ActivityRow,
  Timeline,
  type RowDetail,
} from '@/features/activities/activity-list';
import { NextActivity } from '@/features/activities/next-activity';
import { NowLine } from '@/features/activities/now-line';
import { movePlanTo, planOf, isLong } from '@/features/activities/plan';
import { groupSameTime, withMoments } from '@/features/activities/same-time';
import { SameTimeBox } from '@/features/activities/same-time-box';
import { useDescribePlan } from '@/features/activities/use-describe-plan';
import { describeNight } from '@/features/calendar/night';
import type { LabelledCategory } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { formatMoment } from '@/utils/format-date';
import { dateOf, timeOf, toWallTime } from '@/utils/wall-time';

type TodayPlansProps = {
  inProgress: ActivitySummary[];
  overdue: ActivitySummary[];
  /** In time order, so the first one is what to do now or next. */
  today: ActivitySummary[];
  categories: ReadonlyMap<string, LabelledCategory>;
};

/** What is still to do today: started, overdue, next and later. */
export function TodayPlans({ inProgress, overdue, today, categories }: TodayPlansProps) {
  const { t, language } = useI18n();
  const themeColors = useThemeColors();
  const { now, timeZone, describePlan } = useDescribePlan();
  const [first, ...later] = groupSameTime(withMoments(today), now);
  const [next, ...others] = first ?? [];
  const order = new Map(
    [...inProgress, ...overdue, ...today].map((activity, index) => [activity.id, index]),
  );
  const rowIndex = (id: string) => order.get(id) ?? 0;

  const describeProgress = ({
    totalItems,
    checkedItems,
    startedAt,
  }: ActivitySummary): RowDetail => ({
    isRunning: true,
    text: [
      totalItems > 0 && t('activity.progress', { checked: checkedItems, total: totalItems }),
      startedAt &&
        t('activity.startedAt', { time: formatMoment(startedAt, { language, timeZone }) }),
    ]
      .filter(Boolean)
      .join(' · '),
  });
  const nightOf = (activity: ActivitySummary) => {
    const plan = planOf(activity);
    if (!plan) return undefined;
    const date = dateOf(toWallTime(now, timeZone));
    const item = { ...movePlanTo(plan, timeZone), isLong: isLong(plan) };
    return describeNight(item, date, { today: date, language, t });
  };
  const describeTime = (activity: ActivitySummary): RowDetail => {
    const plan = describePlan(activity);
    if (!plan) return { text: '' };
    const icon = activity.seriesId ? 'repeat' : undefined;
    if (plan.state === 'overdue') {
      const time = plan.day === t('plan.today') ? plan.time : `${plan.day}, ${plan.time}`;
      return { text: `${t('today.overdue')} · ${time}`, tone: 'danger', icon, isHollow: true };
    }
    const night = nightOf(activity);
    const time = night?.from ?? describePlan(activity, night !== undefined)?.time ?? '';
    if (plan.state === 'now') {
      return { text: `${t('plan.now')} · ${time}`, tone: 'accent', icon, night };
    }
    return { text: time, icon, night };
  };
  const row = (activity: ActivitySummary, on: 'canvas' | 'surface' = 'canvas') => (
    <ActivityRow
      key={activity.id}
      activity={activity}
      category={categories.get(activity.categoryId)}
      detail={describeTime(activity)}
      on={on}
    />
  );

  return (
    <Glide>
      <ActivityList
        title={t('activity.inProgress')}
        activities={inProgress}
        categories={categories}
        describe={describeProgress}
      />
      {overdue.length + today.length > 0 ? (
        <Timeline>
          {overdue.map((activity) => (
            <Appear key={activity.id} index={rowIndex(activity.id)}>
              {row(activity)}
            </Appear>
          ))}
          <NowLine time={timeOf(toWallTime(now, timeZone))} />
          {next ? (
            <Appear key={next.activity.id} index={rowIndex(next.activity.id)}>
              <NextActivity
                next={next}
                others={others}
                categories={categories}
                night={nightOf(next.activity)}
              />
            </Appear>
          ) : null}
          {later.map((group) =>
            group.slice(0, 1).map(({ activity }) => (
              <Appear key={activity.id} index={rowIndex(activity.id)}>
                {group.length > 1 ? (
                  <SameTimeBox
                    group={group}
                    categories={categories}
                    renderRow={(entry) => row(entry.activity, 'surface')}
                  />
                ) : (
                  row(activity)
                )}
              </Appear>
            )),
          )}
        </Timeline>
      ) : null}
      <View className="flex-row items-center justify-center gap-2.5 px-gutter py-6">
        <Ionicons name="moon" size={18} color={themeColors['ink-muted']} accessible={false} />
        <Text tone="muted" className="shrink">
          {t('today.end')}
        </Text>
      </View>
    </Glide>
  );
}
