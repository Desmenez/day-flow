import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { BottomBar } from '@/components/ui/bottom-bar';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Text } from '@/components/ui/text';
import { MarkdownView } from '@/features/markdown/markdown-view';
import { OnlineContext } from '@/features/online/online-context';
import { useI18n } from '@/i18n/use-i18n';

import { ContentHeader } from '../content-header';
import { PlanPage } from '../plan-page';

import { useReady } from './use-ready';

/** The weather is for today, because a template has no date. */
const NO_DATE = {};

/** A ready-made template as it will be. Its mini apps can be tried, and forget it afterwards. */
export function ReadyPreview({ id }: { id: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const { templates, states, add } = useReady();
  const template = templates.find((one) => one.id === id);
  const state = states.get(id);
  if (!template || !state) {
    return (
      <View className="flex-1 bg-canvas">
        <EmptyState
          icon="help-circle-outline"
          title={t('template.missing.title')}
          body={t('template.missing.body')}
        />
      </View>
    );
  }
  const { input } = template;
  return (
    <View className="flex-1 bg-canvas">
      <PlanPage cover={undefined} tools={() => null}>
        <ContentHeader content={{ ...input, icon: null, color: null }} tags={input.tags} />
        <OnlineContext value={NO_DATE}>
          <MarkdownView source={input.markdown} title={input.title} />
        </OnlineContext>
      </PlanPage>
      <BottomBar>
        {state.is === 'old' ? (
          <Text variant="detail" className="text-center">
            {t('ready.old')}
          </Text>
        ) : null}
        {state.is === 'added' ? (
          <Button
            label={t('ready.open')}
            icon="checkmark"
            variant="secondary"
            onPress={() => router.push({ pathname: '/template/[id]', params: { id: state.id } })}
          />
        ) : (
          <Button
            label={t(state.is === 'old' ? 'ready.update' : 'ready.add')}
            icon={state.is === 'old' ? 'refresh' : 'add'}
            onPress={() => add([template])}
          />
        )}
      </BottomBar>
    </View>
  );
}
