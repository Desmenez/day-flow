import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, Pressable, View } from 'react-native';

import { BottomBar } from '@/components/ui/bottom-bar';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Text } from '@/components/ui/text';
import type { NewActivity } from '@/db/repositories/activity-repository';
import { useDatabaseQuery } from '@/db/use-database-query';
import { activityRepository, repeats } from '@/features/activities/activity-store';
import { placeOf } from '@/features/activities/describe-plan';
import { firstOf, isEventChoice } from '@/features/activities/plan';
import { findPlanProblems } from '@/features/activities/plan-problems';
import { useDescribePlan } from '@/features/activities/use-describe-plan';
import { returnTo, type ScheduleParams } from '@/features/calendar/schedule-params';
import { startMakingPictures } from '@/features/photos/picture-store';
import { askForReminders } from '@/features/reminders/reminder-store';
import { describeReminder } from '@/features/reminders/reminders';
import { templateRepository } from '@/features/templates/template-store';
import { useConfirmDiscard } from '@/hooks/use-confirm-discard';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n, type Translate } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';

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
      <Stack.Screen options={{ title: t('ai.title') }} />
      <EmptyState icon="clipboard-outline" title={t('ai.gone.title')} body={t('ai.gone.body')} />
    </View>
  );
}

const isReady = (row: ScheduleRow, now: Date) =>
  row.isChosen && findRowProblem(row, now) === undefined;

function toNewActivity({ content, choice }: ScheduleRow, now: Date): NewActivity {
  const { reminder: reminderMinutes, repeat, isAlarm } = choice;
  const isEvent = isEventChoice(choice);
  const plan = { when: firstOf(choice, now), reminderMinutes, repeat, isEvent, isAlarm };
  if (content.kind === 'own') {
    const { title, categoryId, moreCategories, markdown } = content;
    return { ...plan, own: { title, categoryId, moreCategories, markdown } };
  }
  const template = templateRepository.get(content.id);
  if (!template) throw new Error('This template was deleted');
  return { ...plan, template };
}

function Check({ rows, isCutOff, leftOut, otherZone }: PastedAnswer) {
  const { t } = useI18n();
  const router = useRouter();
  const { from = 'today' } = useLocalSearchParams<ScheduleParams>();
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
    startMakingPictures();
    const hasReminder = chosen.some(
      ({ choice }) => choice.reminder !== null && !findPlanProblems(choice, savedAt).isReminderPast,
    );
    if (hasReminder) void askForReminders();
  };

  const edit = useCallback(
    ({ key }: ScheduleRow) => router.push({ pathname: '/ai/edit', params: { key } }),
    [router],
  );

  const warnings = [
    isCutOff && t('ai.cutOff'),
    leftOut > 0 && t('ai.leftOut', { count: leftOut }),
    otherZone && t('ai.otherZone', { place: placeOf(otherZone) }),
  ].filter((warning) => typeof warning === 'string');

  return (
    <View className="flex-1 bg-canvas">
      <Stack.Screen options={{ title: t('ai.title') }} />
      <FlatList
        data={rows}
        keyExtractor={({ key }) => key}
        renderItem={({ item }) => (
          <Row row={item} now={now} overlaps={overlaps.get(item.key)} onEdit={edit} />
        )}
        contentContainerClassName="px-gutter pb-8"
        ListHeaderComponent={
          <View className="gap-2 pb-4 pt-2">
            <Text variant="heading" accessibilityRole="header">
              {t('ai.check')}
            </Text>
            <Text tone="muted">{t('ai.check.body')}</Text>
            {warnings.map((warning) => (
              <Text key={warning} tone="danger" accessibilityRole="alert">
                {warning}
              </Text>
            ))}
          </View>
        }
      />
      <BottomBar>
        <Button
          label={t(total === 1 ? 'ai.save.one' : 'ai.save', { count: total })}
          icon="checkmark"
          isLarge
          disabled={total === 0}
          onPress={save}
        />
      </BottomBar>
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
  const { t } = useI18n();
  const themeColors = useThemeColors();
  const { describePlan, describeRepeat } = useDescribePlan();
  const { key, content, choice, notes, isChosen, missing, pictures } = row;
  const { reminder, isAlarm, repeat } = choice;
  const problem = findRowProblem(row, now);
  const isReminderPast = !problem && findPlanProblems(choice, now).isReminderPast;
  const canChoose = problem === undefined;
  const isChecked = canChoose && isChosen;

  const { start, end, timeZone } = firstOf(choice, now);
  const plan = describePlan({ plannedStart: start, plannedEnd: end, plannedTimeZone: timeZone });
  // An unclear time is only a suggestion, so it isn't shown as if the answer had it.
  const time = !missing && plan ? `${plan.day}, ${plan.time}` : undefined;
  const reminderText =
    reminder === null
      ? t('own.noReminder')
      : t(isAlarm ? 'alarm.label' : 'reminder.label', { reminder: describeReminder(reminder, t) });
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
    <View className="mb-3 flex-row rounded-card bg-surface">
      <Pressable
        accessibilityRole={canChoose ? 'checkbox' : 'button'}
        accessibilityLabel={content.title}
        accessibilityState={canChoose ? { checked: isChecked } : undefined}
        onPress={() => (canChoose ? changeRow(key, { isChosen: !isChosen }) : onEdit(row))}
        className="min-h-touch w-14 items-center pt-4 active:opacity-60"
      >
        <Ionicons
          name={!canChoose ? 'alert-circle-outline' : isChecked ? 'checkbox' : 'square-outline'}
          size={24}
          color={themeColors[!canChoose ? 'danger' : isChecked ? 'accent' : 'ink-muted']}
          accessible={false}
        />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={t('ai.edit', { title: content.title })}
        onPress={() => onEdit(row)}
        className="min-h-touch flex-1 flex-row items-center gap-3 py-4 pr-4 active:opacity-60"
      >
        <View className="flex-1 gap-1">
          <Text variant="strong">{content.title}</Text>
          {time ? <Text>{time}</Text> : null}
          {repeat ? <Text>{describeRepeat(repeat, timeZone)}</Text> : null}
          <Text variant="detail">{reminderText}</Text>
          {content.kind === 'template' ? (
            <Text variant="detail">{t('ai.fromLibrary')}</Text>
          ) : text ? (
            <Text variant="detail" numberOfLines={3}>
              {text}
            </Text>
          ) : null}
          {pictures.length > 0 ? (
            <Text variant="detail">{t('ai.pictures.count', { count: pictures.length })}</Text>
          ) : null}
          {warnings.map((warning) => (
            <Text key={warning} variant="label" tone="danger">
              {warning}
            </Text>
          ))}
        </View>
        <Ionicons
          name="chevron-forward"
          size={18}
          color={themeColors['ink-muted']}
          accessible={false}
        />
      </Pressable>
    </View>
  );
});
