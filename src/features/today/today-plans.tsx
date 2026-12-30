import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { MoreButton } from '@/components/ui/more-button';
import { Appear, Glide, SoftSwap } from '@/components/ui/motion';
import { Text } from '@/components/ui/text';
import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { ActivityRow, Timeline, type RowDetail } from '@/features/activities/activity-list';
import { NextActivity } from '@/features/activities/next-activity';
import { foldedOf } from '@/features/activities/same-time';
import { SameTimeBox } from '@/features/activities/same-time-box';
import type { LabelledCategory } from '@/features/templates/use-categories';
import { useI18n } from '@/i18n/use-i18n';

import { ActivitySheet } from './activity-sheet';
import { countEntries, type TodayEntry } from './arrange-today';
import { useDescribeToday } from './use-describe-today';
import { useShowsSlideHint, type Finishing } from './use-finishing';

/** How many places are visible below the large card, and how many activities of tomorrow. */
const SHOWN = 3;

type Categories = ReadonlyMap<string, LabelledCategory>;

type TodayPlansProps = {
  first?: TodayEntry;
  later: readonly TodayEntry[];
  categories: Categories;
  actionsFor: Finishing['actionsFor'];
};

/** What to do now or next on a large card, and the few after it. The others are folded. */
export function TodayPlans({ first, later, categories, actionsFor }: TodayPlansProps) {
  const { t } = useI18n();
  const showsHint = useShowsSlideHint();
  const [isOpen, setIsOpen] = useState(false);
  const { nightOf, describeRunning, describePlanned } = useDescribeToday();
  const folded = foldedOf(later.length, SHOWN);
  const visible = later.slice(0, later.length - folded);
  const hidden = later.slice(later.length - folded);

  const row = (activity: ActivitySummary, detail: RowDetail, on?: 'surface') => (
    <ActivityRow
      key={activity.id}
      activity={activity}
      category={categories.get(activity.categoryId)}
      detail={detail}
      on={on}
      slide={actionsFor(activity)}
    />
  );
  const place = (entry: TodayEntry): ReactNode => {
    if (entry.kind === 'running') return row(entry.activity, describeRunning(entry.activity));
    const [only] = entry.group;
    if (entry.group.length === 1 && only) return row(only.activity, describePlanned(only.activity));
    return (
      <SameTimeBox
        key={only?.activity.id}
        group={entry.group}
        categories={categories}
        renderRow={({ activity }) => row(activity, describePlanned(activity), 'surface')}
      />
    );
  };

  return (
    <>
      <FirstCard first={first} categories={categories} nightOf={nightOf} />
      {later.length > 0 ? (
        <Glide>
          <Heading>{t('today.later')}</Heading>
          {showsHint ? (
            <Text variant="detail" className="px-gutter pb-1">
              {t('today.slide.hint')}
            </Text>
          ) : null}
          <Timeline>
            {visible.map((entry, index) => (
              <Appear key={keyOf(entry)} index={index + 1}>
                {place(entry)}
              </Appear>
            ))}
            {isOpen && folded > 0 ? <SoftSwap>{hidden.map(place)}</SoftSwap> : null}
          </Timeline>
          {folded > 0 ? (
            <View className="px-gutter">
              <MoreButton
                label={
                  isOpen ? t('common.less') : t('today.showMore', { count: countEntries(hidden) })
                }
                isOpen={isOpen}
                onPress={() => setIsOpen(!isOpen)}
              />
            </View>
          ) : null}
        </Glide>
      ) : null}
    </>
  );
}

const keyOf = (entry: TodayEntry): string | undefined =>
  entry.kind === 'running' ? entry.activity.id : entry.group[0]?.activity.id;

type FirstCardProps = Pick<TodayPlansProps, 'first' | 'categories'> &
  Pick<ReturnType<typeof useDescribeToday>, 'nightOf'>;

function FirstCard({ first, categories, nightOf }: FirstCardProps) {
  if (!first) return null;
  if (first.kind === 'running') {
    return (
      <Appear key={first.activity.id}>
        <NextActivity next={{ activity: first.activity }} others={[]} categories={categories} />
      </Appear>
    );
  }
  const [next, ...others] = first.group;
  return next ? (
    <Appear key={next.activity.id}>
      <NextActivity
        next={next}
        others={others}
        categories={categories}
        night={nightOf(next.activity)}
      />
    </Appear>
  ) : null;
}

type MissedTodayProps = {
  activities: readonly ActivitySummary[];
  categories: Categories;
  finishing: Finishing;
  actionsFor: Finishing['actionsFor'];
};

/**
 * What is left of today, by its name: as a number, the plan of today was mistaken for the one of
 * tomorrow. The first few are here, and all of them in a window.
 */
export function MissedToday({ activities, categories, finishing, actionsFor }: MissedTodayProps) {
  const { t } = useI18n();
  const { describeMissed } = useDescribeToday();
  const [isOpen, setIsOpen] = useState(false);
  // Otherwise, undoing the last one later would open the window again.
  if (isOpen && activities.length === 0) setIsOpen(false);
  if (activities.length === 0) return null;
  const folded = foldedOf(activities.length, SHOWN);
  return (
    <Glide>
      <Heading tone="danger">{t('today.missed')}</Heading>
      <Timeline>
        {activities.slice(0, activities.length - folded).map((activity, index) => (
          <Appear key={activity.id} index={index + 1}>
            <ActivityRow
              activity={activity}
              category={categories.get(activity.categoryId)}
              detail={describeMissed(activity)}
              slide={actionsFor(activity)}
            />
          </Appear>
        ))}
      </Timeline>
      {folded > 0 ? (
        <View className="px-gutter">
          <MoreButton
            label={t('today.showMore', { count: folded })}
            isOpen={false}
            onPress={() => setIsOpen(true)}
          />
        </View>
      ) : null}
      {isOpen ? (
        <ActivitySheet
          title={t('today.missed')}
          hint={t('today.notFinished.hint')}
          activities={activities}
          categories={categories}
          describe={describeMissed}
          finishing={finishing}
          canSkipAll
          onClose={() => setIsOpen(false)}
        />
      ) : null}
    </Glide>
  );
}

type TomorrowPlansProps = {
  /** What is left first, and then what was completed early. */
  activities: readonly ActivitySummary[];
  categories: Categories;
  describe: (activity: ActivitySummary) => RowDetail;
  actionsFor: Finishing['actionsFor'];
  /** Opens the day itself. */
  onOpen: () => void;
};

/** The first ones of tomorrow, for when little is left today. */
export function TomorrowPlans({
  activities,
  categories,
  describe,
  actionsFor,
  onOpen,
}: TomorrowPlansProps) {
  const { t } = useI18n();
  if (activities.length === 0) return null;
  const folded = foldedOf(activities.length, SHOWN);
  return (
    <Glide>
      <Heading>{t('plan.tomorrow')}</Heading>
      <Timeline>
        {activities.slice(0, activities.length - folded).map((activity, index) => (
          <Appear key={activity.id} index={index + 1}>
            <ActivityRow
              activity={activity}
              category={categories.get(activity.categoryId)}
              detail={describe(activity)}
              slide={
                activity.status === 'planned' ? actionsFor(activity, { canDone: false }) : undefined
              }
            />
          </Appear>
        ))}
      </Timeline>
      {folded > 0 ? (
        <View className="px-gutter">
          <MoreButton
            label={t('today.showMore', { count: folded })}
            isOpen={false}
            onPress={onOpen}
          />
        </View>
      ) : null}
    </Glide>
  );
}

function Heading({ children, tone }: { children: string; tone?: 'danger' }) {
  return (
    <Text variant="label" tone={tone} accessibilityRole="header" className="px-gutter pb-1 pt-3">
      {children}
    </Text>
  );
}
