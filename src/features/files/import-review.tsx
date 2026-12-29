import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useNavigation, useRouter } from 'expo-router';
import { memo, useCallback, useRef, useState } from 'react';
import { FlatList, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { IconButton } from '@/components/ui/icon-button';
import { Text } from '@/components/ui/text';
import { MarkdownView } from '@/features/markdown/markdown-view';
import { PlanScrollView } from '@/features/markdown/plan-scroll-view';
import { ContentHeader } from '@/features/templates/content-header';
import { templateRepository } from '@/features/templates/template-store';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';

import { defaultChoice, toImport, type Choice, type ImportRow } from './compare-templates';
import { ImportGone } from './import-gone';
import { ImportNotes } from './import-notes';
import { getPendingTemplates, type PendingImport } from './pending-import';

/** Shows what files have in them, and saves what the user chooses. */
export function ImportReview() {
  // Read once: another file could arrive while this is open.
  const [pending] = useState(getPendingTemplates);
  return pending ? <Review {...pending} /> : <ImportGone />;
}

function Review({ rows, problems, activitiesLeft, othersLeft }: PendingImport) {
  const { t } = useI18n();
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const [choices, setChoices] = useState(() => rows.map(defaultChoice));
  const [preview, setPreview] = useState<ImportRow>();
  const isSaved = useRef(false);

  const choose = useCallback((index: number, choice: Choice) => {
    setChoices((current) => current.map((old, i) => (i === index ? choice : old)));
  }, []);
  const total = choices.filter((choice) => choice !== 'skip').length;
  const count = (state: ImportRow['state']) => rows.filter((row) => row.state === state).length;

  const save = () => {
    // Ignores a second tap that arrives before this screen closes.
    if (isSaved.current) return;
    isSaved.current = attempt(t, () => templateRepository.import(toImport(rows, choices)));
    if (!isSaved.current) return;
    // Another screen below can have text that isn't saved, so it stays.
    const isAboveTabs = (navigation.getState()?.routes.length ?? 0) <= 2;
    if (isAboveTabs) router.dismissTo('/library');
    else router.back();
  };

  return (
    <View className="flex-1 bg-canvas">
      <Stack.Screen options={{ title: t('import.title') }} />
      <FlatList
        data={rows}
        keyExtractor={(_row, index) => String(index)}
        renderItem={({ item, index }) => (
          <Row
            row={item}
            index={index}
            choice={choices[index] ?? 'skip'}
            onChoose={choose}
            onPreview={setPreview}
          />
        )}
        contentContainerClassName="px-gutter pb-8"
        ListHeaderComponent={
          <Text tone="muted" className="pb-3">
            {t('import.summary', {
              added: count('new'),
              changed: count('changed'),
              same: count('same'),
            })}
          </Text>
        }
        ListFooterComponent={
          <View className="gap-3 pt-6">
            {activitiesLeft > 0 ? (
              <Text variant="label">{t('import.activitiesLeft', { count: activitiesLeft })}</Text>
            ) : null}
            {othersLeft > 0 ? (
              <Text variant="label">{t('import.othersLeft', { count: othersLeft })}</Text>
            ) : null}
            {problems.length > 0 ? (
              <Text variant="strong">{t('import.problems', { count: problems.length })}</Text>
            ) : null}
            {problems.map(({ name, problem }, index) => (
              <View key={index}>
                <Text>{name || t('import.sharedText')}</Text>
                <Text variant="label" tone="danger">
                  {t(`import.problem.${problem}`)}
                </Text>
              </View>
            ))}
          </View>
        }
      />
      <View
        className="border-t border-line bg-surface px-gutter pt-3"
        style={{ paddingBottom: insets.bottom + 12 }}
      >
        <Button
          label={t('import.confirm', { count: total })}
          icon="download-outline"
          disabled={total === 0}
          onPress={save}
        />
      </View>
      {preview ? <Preview row={preview} onClose={() => setPreview(undefined)} /> : null}
    </View>
  );
}

type RowProps = {
  row: ImportRow;
  index: number;
  choice: Choice;
  onChoose: (index: number, choice: Choice) => void;
  onPreview: (row: ImportRow) => void;
};

const Row = memo(function Row({ row, index, choice, onChoose, onPreview }: RowProps) {
  const { t } = useI18n();
  const themeColors = useThemeColors();
  const { input, notes, state, hasSameTitle } = row;
  const isAdded = choice !== 'skip';
  const label = t(`import.state.${state}`);

  return (
    <View className="gap-2 border-b border-line py-3">
      <View className="flex-row items-center">
        <Pressable
          accessibilityRole={state === 'new' ? 'checkbox' : undefined}
          accessibilityState={state === 'new' ? { checked: isAdded } : undefined}
          accessibilityLabel={`${input.title}, ${label}`}
          disabled={state !== 'new'}
          onPress={() => onChoose(index, isAdded ? 'skip' : 'add')}
          className="min-h-touch flex-1 flex-row items-center gap-3 active:opacity-60"
        >
          <Ionicons
            name={
              state === 'same'
                ? 'checkmark-done'
                : state === 'changed'
                  ? 'git-compare-outline'
                  : isAdded
                    ? 'checkbox'
                    : 'square-outline'
            }
            size={24}
            color={themeColors[state === 'same' ? 'ink-muted' : 'accent']}
            accessible={false}
          />
          <View className="flex-1">
            <Text variant="strong" tone={state === 'same' ? 'muted' : 'ink'} numberOfLines={2}>
              {input.title || t('import.noTitle')}
            </Text>
            <Text variant="detail">{label}</Text>
          </View>
        </Pressable>
        <IconButton
          icon="eye-outline"
          label={t('import.preview', { title: input.title })}
          onPress={() => onPreview(row)}
        />
      </View>
      {state === 'changed' ? (
        <View className="gap-2">
          <View className="flex-row flex-wrap gap-2">
            {(['both', 'update', 'skip'] as const).map((option) => (
              <Chip
                key={option}
                label={t(`import.choice.${option}`)}
                selected={choice === option}
                onPress={() => onChoose(index, option)}
              />
            ))}
          </View>
          {choice === 'update' ? (
            <Text variant="label" tone="danger" accessibilityLiveRegion="polite">
              {t('import.update.body')}
            </Text>
          ) : null}
        </View>
      ) : null}
      {state === 'same' ? null : (
        <ImportNotes notes={notes} hasSameTitle={state === 'new' && hasSameTitle} />
      )}
    </View>
  );
});

function Preview({ row: { input }, onClose }: { row: ImportRow; onClose: () => void }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  return (
    <Modal animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View
        className="flex-1 bg-canvas"
        style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
      >
        <PlanScrollView contentContainerClassName="px-gutter py-5">
          <ContentHeader content={{ ...input, icon: null, color: null }} tags={input.tags} />
          {input.markdown.trim() ? (
            <MarkdownView source={input.markdown} title={input.title} />
          ) : (
            <Text tone="muted">{t('template.noContent')}</Text>
          )}
        </PlanScrollView>
        <View className="border-t border-line px-gutter py-3">
          <Button label={t('import.preview.close')} variant="secondary" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}
