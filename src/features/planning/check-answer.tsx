import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { IconButton } from '@/components/ui/icon-button';
import { Text } from '@/components/ui/text';
import type { NewActivity } from '@/db/repositories/activity-repository';
import { useDatabaseQuery } from '@/db/use-database-query';
import { activityRepository, repeats } from '@/features/activities/activity-store';
import { placeOf } from '@/features/activities/describe-plan';
import { describeRepeat } from '@/features/activities/describe-repeat';
import { firstOf } from '@/features/activities/plan';
import { findPlanProblems } from '@/features/activities/plan-problems';
import { useDescribePlan } from '@/features/activities/use-describe-plan';
import { returnTo, type ScheduleParams } from '@/features/calendar/schedule-params';
import { fitsRichText } from '@/features/markdown/rich-text-limits';
import { askForReminders } from '@/features/reminders/reminder-store';
import { describeReminder } from '@/features/reminders/reminders';
import { templateRepository } from '@/features/templates/template-store';
import { useConfirmDiscard } from '@/hooks/use-confirm-discard';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n, type Translate } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';
import { dateOf, toWallTime } from '@/utils/wall-time';

import { changeRow, setRequest, useAnswer, type PastedAnswer } from './planning-store';
import {
  findRowOverlaps,
  findRowProblem,
  firstPlanOf,
  previewOf,
  rowsRange,
  type RowNote,
  type RowProblem,
  type ScheduleRow,
} from './schedule-rows';

/** Shows what an assistant planned, and saves what the user chooses. */
export function CheckAnswer() {
  const { t } = useI18n();
  const answer = useAnswer();
  if (answer) return <Check {...answer} />;
  return (
    <View className="flex-1 bg-canvas">
      <Stack.Screen options={{ title: t('ai.check') }} />
      <EmptyState icon="clipboard-outline" title={t('ai.gone.title')} body={t('ai.gone.body')} />
    </View>
  );
}

const isReady = (row: ScheduleRow, now: Date) =>
  row.isChosen && findRowProblem(row, now) === undefined;

function toNewActivity({ content, choice }: ScheduleRow, now: Date): NewActivity {
  const { reminder: reminderMinutes, repeat } = choice;
  const plan = { when: firstOf(choice, now), reminderMinutes, repeat };
  if (content.kind === 'own') {
    const { title, categoryId, markdown } = content;
    return { ...plan, own: { title, categoryId, markdown } };
  }
  const template = templateRepository.get(content.id);
  if (!template) throw new Error('This template was deleted');
  return { ...plan, template };
}

function Check({ rows, isCutOff, leftOut, otherZone }: PastedAnswer) {
  const { t } = useI18n();
  const router = useRouter();
  const { from = 'today' } = useLocalSearchParams<ScheduleParams>();
  const insets = useSafeAreaInsets();
  const { now } = useDescribePlan();
  const [isSaved, setIsSaved] = useState(false);
  const isSaving = useRef(false);

  const [searchFrom, searchTo] = rowsRange(rows, now);
  const saved = useDatabaseQuery(
    useCallback(() => repeats.listPlannedBetween(searchFrom, searchTo), [searchFrom, searchTo]),
  );
  const overlaps = useMemo(
    // What was just saved would overlap itself while the screen closes.
    () => (isSaved ? new Map<string, string[]>() : findRowOverlaps(rows, saved, now)),
    [rows, saved, now, isSaved],
  );
  const total = rows.filter((row) => isReady(row, now)).length;

  useConfirmDiscard(true, isSaved);
  useEffect(() => {
    if (!isSaved) return;
    const plan = firstPlanOf(rows, new Date());
    setRequest('');
    if (plan) returnTo(router, from, plan);
    // Only when it's saved. The rows don't change any more.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSaved]);

  const save = () => {
    // Ignores a second tap that arrives before this screen closes.
    if (isSaving.current) return;
    const savedAt = new Date();
    const chosen = rows.filter((row) => isReady(row, savedAt));
    if (chosen.length !== total) return Alert.alert(t('plan.error.over'));
    isSaving.current = attempt(t, () =>
      activityRepository.scheduleAll(chosen.map((row) => toNewActivity(row, savedAt))),
    );
    if (!isSaving.current) return;
    setIsSaved(true);
    const hasReminder = chosen.some(
      ({ choice }) => choice.reminder !== null && !findPlanProblems(choice, savedAt).isReminderPast,
    );
    if (hasReminder) void askForReminders();
  };

  const edit = useCallback(
    ({ key, content }: ScheduleRow) => {
      const open = () => router.push({ pathname: '/ai/edit', params: { key } });
      if (content.kind === 'template' || fitsRichText(content.markdown)) return open();
      Alert.alert(t('own.simplify.title'), t('own.simplify.body'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('own.simplify.confirm'), onPress: open },
      ]);
    },
    [router, t],
  );

  const warnings = [
    isCutOff && t('ai.cutOff'),
    leftOut > 0 && t('ai.leftOut', { count: leftOut }),
    otherZone && t('ai.otherZone', { place: placeOf(otherZone) }),
  ].filter((warning) => typeof warning === 'string');

  return (
    <View className="flex-1 bg-canvas">
      <Stack.Screen options={{ title: t('ai.check') }} />
      <FlatList
        data={rows}
        keyExtractor={({ key }) => key}
        renderItem={({ item }) => (
          <Row row={item} now={now} overlaps={overlaps.get(item.key)} onEdit={edit} />
        )}
        contentContainerClassName="px-gutter pb-8"
        ListHeaderComponent={
          <View className="gap-2 pb-3">
            <Text tone="muted">{t('ai.check.body')}</Text>
            {warnings.map((warning) => (
              <Text key={warning} tone="danger" accessibilityRole="alert">
                {warning}
              </Text>
            ))}
          </View>
        }
      />
      <View
        className="border-t border-line bg-surface px-gutter pt-3"
        style={{ paddingBottom: insets.bottom + 12 }}
      >
        <Button
          label={t('ai.save', { count: total })}
          icon="checkmark"
          disabled={total === 0}
          onPress={save}
        />
      </View>
    </View>
  );
}

function describeProblem(problem: RowProblem, t: Translate): string {
  if (problem === 'date' || problem === 'time') return t(`ai.missing.${problem}`);
  return t(`plan.error.${problem}`);
}

function describeNote(note: RowNote, t: Translate): string {
  if (note.kind === 'category') return t('import.note.category', { name: note.name });
  if (note.kind === 'repeat') return t('import.note.repeat');
  if ('name' in note) return t(`ai.note.${note.kind}`, { name: note.name });
  return t(`ai.note.${note.kind}`);
}

type RowProps = {
  row: ScheduleRow;
  now: Date;
  overlaps: string[] | undefined;
  onEdit: (row: ScheduleRow) => void;
};

const Row = memo(function Row({ row, now, overlaps = [], onEdit }: RowProps) {
  const { t, language } = useI18n();
  const themeColors = useThemeColors();
  const { describePlan } = useDescribePlan();
  const { key, content, choice, notes, isChosen, missing } = row;
  const { reminder, repeat } = choice;
  const problem = findRowProblem(row, now);
  const isReminderPast = !problem && findPlanProblems(choice, now).isReminderPast;
  const canChoose = problem === undefined;
  const isChecked = canChoose && isChosen;

  const { start, end, timeZone } = firstOf(choice, now);
  const plan = describePlan({ plannedStart: start, plannedEnd: end, plannedTimeZone: timeZone });
  const today = dateOf(toWallTime(now, timeZone));
  // An unclear time is only a suggestion, so it isn't shown as if the answer had it.
  const time = !missing && plan ? `${plan.day}, ${plan.time}` : undefined;
  const reminderText =
    reminder === null
      ? t('own.noReminder')
      : t('reminder.label', { reminder: describeReminder(reminder, t) });
  const text = useMemo(
    () => (content.kind === 'own' ? previewOf(content.markdown) : ''),
    [content],
  );
  const warnings = [
    problem && describeProblem(problem, t),
    ...notes.map((note) => describeNote(note, t)),
    isReminderPast && t('reminder.past'),
    overlaps.length > 0 && `${t('plan.overlaps')} ${overlaps.join(', ')}`,
  ].filter((warning) => typeof warning === 'string');

  return (
    <View className="flex-row border-b border-line py-3">
      <Pressable
        accessibilityRole={canChoose ? 'checkbox' : 'button'}
        accessibilityState={canChoose ? { checked: isChecked } : undefined}
        onPress={() => (canChoose ? changeRow(key, { isChosen: !isChosen }) : onEdit(row))}
        className="min-h-touch flex-1 flex-row gap-3 active:opacity-60"
      >
        <Ionicons
          name={!canChoose ? 'alert-circle-outline' : isChecked ? 'checkbox' : 'square-outline'}
          size={24}
          color={themeColors[!canChoose ? 'danger' : isChecked ? 'accent' : 'ink-muted']}
          accessible={false}
        />
        <View className="flex-1 gap-1">
          <Text variant="strong">{content.title}</Text>
          {time ? <Text>{time}</Text> : null}
          {repeat ? <Text>{describeRepeat(repeat, { t, language, today })}</Text> : null}
          <Text variant="detail">{reminderText}</Text>
          {content.kind === 'template' ? (
            <Text variant="detail">{t('ai.fromLibrary')}</Text>
          ) : text ? (
            <Text variant="detail" numberOfLines={3}>
              {text}
            </Text>
          ) : null}
          {warnings.map((warning) => (
            <Text key={warning} variant="label" tone="danger">
              {warning}
            </Text>
          ))}
        </View>
      </Pressable>
      <IconButton
        icon="create-outline"
        label={t('ai.edit', { title: content.title })}
        onPress={() => onEdit(row)}
      />
    </View>
  );
});
