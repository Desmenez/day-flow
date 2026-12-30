import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, Share, View } from 'react-native';

import { BottomBar } from '@/components/ui/bottom-bar';
import { Button } from '@/components/ui/button';
import { CheckRow } from '@/components/ui/check-row';
import { Chip } from '@/components/ui/chip';
import { HeaderButton } from '@/components/ui/header-button';
import { MoreButton } from '@/components/ui/more-button';
import { SwitchRow } from '@/components/ui/switch-row';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { useDatabaseQuery } from '@/db/use-database-query';
import { repeats } from '@/features/activities/activity-store';
import { searchRange } from '@/features/activities/overlaps';
import { useDescribePlan } from '@/features/activities/use-describe-plan';
import type { ScheduleParams } from '@/features/calendar/schedule-params';
import { useWantsMiniApps } from '@/features/mini-apps/mini-apps-wanted';
import { useWantsOnline } from '@/features/online/online-wanted';
import { askForPictures, useWantsPictures } from '@/features/photos/picture-store';
import { templateRepository } from '@/features/templates/template-store';
import { findCategoryId, useCategories } from '@/features/templates/use-categories';
import { useAiClipboard } from '@/hooks/use-ai-clipboard';
import { useKeyboardVisible } from '@/hooks/use-keyboard-visible';
import { useI18n } from '@/i18n/use-i18n';
import { dateOf, isTimeZone, timeOf, toWallTime } from '@/utils/wall-time';

import { AnswerParts } from './answer-parts';
import { busyKey, listBusyTimes, promptDates, type BusyTime } from './busy-times';
import { GetAnswer, type Asked } from './get-answer';
import { setAnswer, setRequest, useRequest } from './planning-store';
import { PromptPreview } from './prompt-preview';
import { readAnswer } from './read-answer';
import { buildSchedulePrompt } from './schedule-prompt';
import { markDuplicates, rowsRange, toRow } from './schedule-rows';
import { describeChosen, type ChosenTime, type When } from './when';

/** How many templates are listed before the user asks for all. */
const FEW_TEMPLATES = 8;
const IDEAS = ['cook', 'workout', 'study', 'trip'] as const;

/**
 * Asks the user what they want, gives it to the AI app that they choose, and reads the answer
 * that they paste. Dayflow itself never talks to an AI.
 */
export function PlanWithAi() {
  const { t, language } = useI18n();
  const router = useRouter();
  const { from, date, time, end, endDate, asksNew } = useLocalSearchParams<ScheduleParams>();
  const headerHeight = useHeaderHeight();
  const isKeyboardVisible = useKeyboardVisible();
  const { now, timeZone, describeDay } = useDescribePlan();
  const { categories } = useCategories();
  const request = useRequest();
  const wantsPictures = useWantsPictures();
  const wantsMiniApps = useWantsMiniApps();

  const [asked, setAsked] = useState<Asked>();
  // They may have asked before, and closed this screen while they waited.
  const [hasOldRequest] = useState(() => !asksNew && request.trim() !== '');
  const [chosen] = useState<ChosenTime | undefined>(() =>
    date && (time || date !== dateOf(toWallTime(now, timeZone)))
      ? { date, time, end, endDate }
      : undefined,
  );
  const [when, setWhen] = useState<When | undefined>(chosen);
  const [showsMore, setShowsMore] = useState(false);
  const [showsPrompt, setShowsPrompt] = useState(false);
  const [sharesBusy, setSharesBusy] = useState(false);
  const [keptPrivate, setKeptPrivate] = useState<ReadonlySet<string>>(new Set());
  const [sharesTemplates, setSharesTemplates] = useState(false);
  const [chosenTemplates, setChosenTemplates] = useState<ReadonlySet<string>>(new Set());

  const [searchFrom, searchTo] = searchRange(...promptDates(now, timeZone));
  const nearby = useDatabaseQuery(
    useCallback(() => repeats.listPlannedBetween(searchFrom, searchTo), [searchFrom, searchTo]),
  );
  const busyTimes = useMemo(() => listBusyTimes(nearby, now, timeZone), [nearby, now, timeZone]);
  const templates = useDatabaseQuery(templateRepository.list);

  const wantsOnline = useWantsOnline();
  const prompt = buildSchedulePrompt({
    request,
    when,
    now,
    timeZone,
    language,
    categoryIds: categories.map(({ id }) => id),
    busyTimes: sharesBusy ? busyTimes.filter((time) => !keptPrivate.has(busyKey(time))) : [],
    templates: sharesTemplates
      ? templates.filter(({ id }) => chosenTemplates.has(id)).map(({ title }) => title)
      : [],
    hasPictures: wantsPictures,
    hasMiniApps: wantsMiniApps,
    hasOnline: wantsOnline,
  });

  const openAnswer = (text: string) => {
    const read = readAnswer(text);
    if (read.problem) {
      const messages = {
        empty: 'editor.paste.empty',
        tooBig: 'editor.paste.tooBig',
        prompt: 'editor.paste.isPrompt',
        nothing: 'ai.problem.nothing',
        newer: 'ai.problem.newer',
      } as const;
      Alert.alert(t(messages[read.problem]));
      return;
    }
    const pastedAt = new Date();
    const answerZone = isTimeZone(read.timeZone) ? read.timeZone : timeZone;
    const rows = read.activities.map((activity, index) =>
      toRow(activity, String(index), {
        now: pastedAt,
        timeZone,
        answerZone,
        findCategoryId: (name) => findCategoryId(categories, name),
        templates,
        untitled: t('own.new'),
        wantsPictures,
        wantsMiniApps,
        wantsOnline,
      }),
    );
    // They wait until the user has saved the activities.
    askForPictures(rows.flatMap(({ pictures }) => pictures));
    const saved = repeats.listPlannedBetween(...rowsRange(rows, pastedAt));
    setAnswer({
      rows: markDuplicates(rows, saved, pastedAt),
      isCutOff: read.isCutOff,
      leftOut: read.leftOut,
      otherZone: answerZone === timeZone ? undefined : answerZone,
    });
    router.push({ pathname: '/ai/check', params: { from } });
  };
  const { copy, paste } = useAiClipboard(prompt, openAnswer, () => setAsked('copied'));

  /** Android then shows the apps that take text. The user sends it there themselves. */
  const ask = async () => {
    try {
      await Share.share({ message: prompt });
      setAsked('shared');
    } catch (error) {
      console.warn('Sharing the question failed', error);
      Alert.alert(t('ai.ask.failed'));
    }
  };

  const ideas = IDEAS.map((idea) => ({
    idea,
    label: t(`ai.idea.${idea}`),
    text: t(`ai.idea.${idea}.text`),
  }));
  // Nothing that the user wrote may be replaced.
  const showsIdeas = !request.trim() || ideas.some(({ text }) => text === request);
  const times: { label: string; value: When | undefined }[] = [
    ...(chosen
      ? [
          {
            label: describeChosen(chosen, describeDay),
            value: chosen,
          },
        ]
      : []),
    { label: t('ai.when.any'), value: undefined },
    { label: t('ai.when.today'), value: 'today' },
    { label: t('ai.when.week'), value: 'week' },
  ];

  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
      className="flex-1 bg-canvas"
    >
      <Stack.Screen
        options={{
          title: t('ai.title'),
          headerRight:
            request && !asked
              ? () => <HeaderButton label={t('ai.request.clear')} onPress={() => setRequest('')} />
              : undefined,
        }}
      />
      {asked ? (
        <GetAnswer {...{ asked, request }} onPaste={paste} onAskAgain={() => setAsked(undefined)} />
      ) : (
        <>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="gap-6 px-gutter pb-12 pt-2"
          >
            <View className="gap-3">
              <TextField
                label={t('ai.request')}
                value={request}
                onChangeText={setRequest}
                placeholder={t('ai.request.placeholder')}
                multiline
                textAlignVertical="top"
                style={{ minHeight: 112 }}
              />
              {showsIdeas ? (
                <View className="flex-row flex-wrap gap-2">
                  {ideas.map(({ idea, label, text }) => (
                    <Chip
                      key={idea}
                      label={label}
                      selected={request === text}
                      onPress={() => setRequest(request === text ? '' : text)}
                    />
                  ))}
                </View>
              ) : null}
            </View>
            <Choices label={t('ai.when')}>
              {times.map(({ label, value }) => (
                <Chip
                  key={label}
                  label={label}
                  selected={when === value}
                  onPress={() => setWhen(value)}
                />
              ))}
            </Choices>
            <View className="gap-3">
              <SwitchRow
                label={t('ai.busy')}
                detail={t('ai.busy.detail')}
                isOn={sharesBusy}
                onToggle={() => setSharesBusy(!sharesBusy)}
              />
              {sharesBusy ? (
                <BusyTimes
                  times={busyTimes}
                  keptPrivate={keptPrivate}
                  onToggle={(key) => setKeptPrivate(toggled(keptPrivate, key))}
                />
              ) : null}
            </View>
            <View className="gap-4">
              <MoreButton
                label={t('ai.more')}
                isOpen={showsMore}
                onPress={() => setShowsMore(!showsMore)}
              />
              {showsMore ? (
                <>
                  <AnswerParts />
                  <SwitchRow
                    label={t('ai.templates')}
                    detail={t('ai.templates.detail')}
                    isOn={sharesTemplates}
                    onToggle={() => setSharesTemplates(!sharesTemplates)}
                  />
                  {sharesTemplates ? (
                    <TemplateChoices
                      templates={templates}
                      chosen={chosenTemplates}
                      onToggle={(id) => setChosenTemplates(toggled(chosenTemplates, id))}
                    />
                  ) : null}
                </>
              ) : null}
              <MoreButton
                label={t('ai.prompt.all')}
                isOpen={showsPrompt}
                onPress={() => setShowsPrompt(!showsPrompt)}
              />
              {showsPrompt ? <PromptPreview prompt={prompt} /> : null}
            </View>
          </ScrollView>
          {/* The keyboard needs the room while writing. */}
          {isKeyboardVisible ? null : (
            <BottomBar>
              <Button
                label={t('ai.ask')}
                icon="sparkles"
                isLarge
                disabled={!request.trim()}
                onPress={() => void ask()}
              />
              <Text variant="caption" className="text-center">
                {t('ai.ask.detail')}
              </Text>
              <View className="flex-row flex-wrap justify-center">
                <HeaderButton label={t('ai.ask.copy')} disabled={!request.trim()} onPress={copy} />
                {hasOldRequest ? (
                  <HeaderButton label={t('ai.answer.paste')} onPress={paste} />
                ) : null}
              </View>
            </BottomBar>
          )}
        </>
      )}
    </KeyboardAvoidingView>
  );
}

function toggled(set: ReadonlySet<string>, key: string): ReadonlySet<string> {
  const next = new Set(set);
  if (!next.delete(key)) next.add(key);
  return next;
}

type BusyTimesProps = {
  times: BusyTime[];
  keptPrivate: ReadonlySet<string>;
  onToggle: (key: string) => void;
};

function BusyTimes({ times, keptPrivate, onToggle }: BusyTimesProps) {
  const { t } = useI18n();
  const { describeDay } = useDescribePlan();
  if (times.length === 0) return <Text tone="muted">{t('ai.busy.none')}</Text>;
  const days = [...new Set(times.map(({ start }) => dateOf(start)))];
  return (
    <View className="gap-3">
      <Text variant="detail">{t('ai.busy.choose')}</Text>
      {days.map((day) => (
        <Choices key={day} label={describeDay(day)}>
          {times
            .filter(({ start }) => dateOf(start) === day)
            .map((time) => (
              <Chip
                key={busyKey(time)}
                label={`${timeOf(time.start)}–${timeOf(time.end)}`}
                selected={!keptPrivate.has(busyKey(time))}
                onPress={() => onToggle(busyKey(time))}
              />
            ))}
        </Choices>
      ))}
    </View>
  );
}

const Choices = ({ label, children }: { label: string; children: ReactNode }) => (
  <View>
    <Text variant="label" className="mb-2">
      {label}
    </Text>
    <View className="flex-row flex-wrap gap-2">{children}</View>
  </View>
);

type TemplateChoicesProps = {
  templates: { id: string; title: string }[];
  chosen: ReadonlySet<string>;
  onToggle: (id: string) => void;
};

function TemplateChoices({ templates, chosen, onToggle }: TemplateChoicesProps) {
  const { t } = useI18n();
  const [showsAll, setShowsAll] = useState(false);
  if (templates.length === 0) return <Text tone="muted">{t('ai.templates.none')}</Text>;
  const shown = showsAll ? templates : templates.slice(0, FEW_TEMPLATES);
  return (
    <View>
      {shown.map(({ id, title }) => (
        <CheckRow key={id} label={title} isChecked={chosen.has(id)} onToggle={() => onToggle(id)} />
      ))}
      {shown.length < templates.length ? (
        <Button
          label={t('ai.templates.all', { count: templates.length })}
          variant="secondary"
          onPress={() => setShowsAll(true)}
        />
      ) : null}
    </View>
  );
}
