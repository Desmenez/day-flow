import { useRouter } from 'expo-router';
import { Fragment, useMemo } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBarSpace } from '@/components/ui/bar-space';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { FloatingButton } from '@/components/ui/floating-button';
import { BarFade, Glow } from '@/components/ui/gradients';
import { IconButton } from '@/components/ui/icon-button';
import { ScreenTitle } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { useDatabaseQuery } from '@/db/use-database-query';
import { activityRepository } from '@/features/activities/activity-store';
import { LibraryMenu } from '@/features/files/library-menu';
import {
  lastChanged,
  planItem,
  plansIn,
  templateItem,
  type LibraryGroup,
} from '@/features/library/library';
import { LibraryTiles } from '@/features/library/library-tiles';
import { usePlans, useTemplates } from '@/features/library/use-library';
import { useLibraryRows } from '@/features/library/use-library-rows';
import { useNow } from '@/hooks/use-now';
import { useI18n } from '@/i18n/use-i18n';

const NO_FILTER = {};
const LAST_CHANGED = 8;

/** Everything the user has: its groups, and what changed last. */
export default function LibraryScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const space = useBarSpace();
  const now = useNow();
  const plans = usePlans();
  const templates = useTemplates(NO_FILTER);
  const done = useDatabaseQuery(activityRepository.countCompleted);
  const items = useMemo(
    () => lastChanged([...plans.map(planItem), ...templates.map(templateItem)], LAST_CHANGED),
    [plans, templates],
  );
  const { renderRow, menu } = useLibraryRows(plans);

  const open = (group: LibraryGroup) =>
    router.push({ pathname: '/library/[group]', params: { group } });

  return (
    <View className="flex-1 bg-canvas" style={{ paddingTop: insets.top }}>
      <Glow />
      <ScrollView contentContainerClassName="grow" contentContainerStyle={{ paddingBottom: space }}>
        <View className="flex-row items-start justify-between px-gutter">
          <View className="flex-1">
            <ScreenTitle title={t('tabs.library')} />
          </View>
          <View className="flex-row gap-2 pt-[17px]">
            <IconButton
              variant="round"
              icon="search"
              label={t('library.all')}
              onPress={() => open('all')}
            />
            <LibraryMenu filter={NO_FILTER} />
          </View>
        </View>
        <LibraryTiles
          counts={{
            scheduled: plansIn('scheduled', plans, now).length,
            events: plansIn('events', plans, now).length,
            repeats: plansIn('repeats', plans, now).length,
            templates: templates.length,
            done,
          }}
          onOpen={open}
        />
        {items.length > 0 ? (
          <>
            <Text variant="label" accessibilityRole="header" className="px-gutter pb-1 pt-6">
              {t('library.lastChanged')}
            </Text>
            {items.map((item) => (
              <Fragment key={`${item.kind} ${item.id}`}>{renderRow(item)}</Fragment>
            ))}
          </>
        ) : (
          <View className="flex-1 pt-10">
            <EmptyState
              icon="library-outline"
              title={t('library.nothing.title')}
              body={t('library.nothing.body')}
            >
              <Button
                label={t('library.ready')}
                icon="sparkles-outline"
                variant="secondary"
                onPress={() => router.push('/template/ready')}
              />
            </EmptyState>
          </View>
        )}
      </ScrollView>
      <BarFade />
      <FloatingButton
        label={t('own.new')}
        onPress={() => router.push({ pathname: '/activity/new', params: { from: 'library' } })}
      />
      {menu}
    </View>
  );
}
