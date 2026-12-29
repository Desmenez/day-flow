import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, TextInput, View } from 'react-native';
import type { EnrichedTextInputInstance } from 'react-native-enriched-html';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip } from '@/components/ui/chip';
import { HeaderButton } from '@/components/ui/header-button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Text } from '@/components/ui/text';
import type { OwnContent } from '@/db/repositories/activity-repository';
import { firstLineOf, type EditorText } from '@/features/markdown/editor-text';
import { MarkdownInput } from '@/features/markdown/markdown-input';
import { MarkdownView } from '@/features/markdown/markdown-view';
import { PlanScrollView } from '@/features/markdown/plan-scroll-view';
import { restoreMiniApps } from '@/features/markdown/mini-app';
import type { PhotoPlace } from '@/features/markdown/photo-edit-context';
import { writeCover, writeTaskPhoto } from '@/features/markdown/photo-text';
import { readRichText } from '@/features/markdown/rich-text';
import { RichTextInput } from '@/features/markdown/rich-text-input';
import { PhotoEditing } from '@/features/photos/photo-editing';
import { askForReminders } from '@/features/reminders/reminder-store';
import { describeReminder } from '@/features/reminders/reminders';
import { CategoryPicker } from '@/features/templates/category-picker';
import { useConfirmDiscard } from '@/hooks/use-confirm-discard';
import { useKeyboardVisible } from '@/hooks/use-keyboard-visible';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';
import { dateOf, toWallTime } from '@/utils/wall-time';

import { describeRepeat } from './describe-repeat';
import { useOverlaps } from './overlap-notice';
import { firstOf, isEventChoice, type PlanChoice } from './plan';
import { PlanFields, usePlanProblems } from './plan-fields';
import { shortenTitle } from './shorten-title';
import { useDescribePlan } from './use-describe-plan';

type Mode = 'write' | 'preview' | 'details';

type OwnActivityEditorProps = {
  screenTitle: string;
  title: string;
  categoryId: string;
  /** From `toEditorText`. */
  text: EditorText;
  /** Only for a new activity. The time of an existing one has its own screen. */
  plan?: PlanChoice;
  onSave: (content: OwnContent, choice: PlanChoice | undefined) => void;
  /** Runs once the screen may close. */
  onSaved: (choice: PlanChoice | undefined) => void;
  /** Saving only hands the activity to another screen, which plans it. */
  isDraft?: boolean;
  /** Opens on the time, for example because it has to be corrected. */
  startsOnPlan?: boolean;
  /** These are offered until the user writes something. */
  onChooseTemplate?: () => void;
  onPlanWithAi?: () => void;
};

/** Writes an activity without a template: a title, rich text, and when to do it. */
export function OwnActivityEditor(props: OwnActivityEditorProps) {
  const { screenTitle, text, isDraft, onSave, onSaved, onChooseTemplate, onPlanWithAi } = props;
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const isKeyboardVisible = useKeyboardVisible();
  const colors = useThemeColors();

  const input = useRef<EnrichedTextInputInstance>(null);
  /** Only for text that the visual editor can't hold. It is saved exactly as written. */
  const written = 'markdown' in text ? text.markdown : undefined;
  const miniApps = 'miniApps' in text ? text.miniApps : [];
  const [markdown, setMarkdown] = useState(written);
  /** What the visual editor had when Preview was opened. */
  const [previewed, setPreviewed] = useState('');
  const [cover, setCover] = useState(text.cover);
  const [mode, setMode] = useState<Mode>(
    // An answer from an assistant is read first, and changed only if something is wrong.
    props.startsOnPlan ? 'details' : isDraft && written !== undefined ? 'preview' : 'write',
  );
  const [title, setTitle] = useState(props.title);
  const [categoryId, setCategoryId] = useState(props.categoryId);
  const [choice, setChoice] = useState(props.plan);
  const [hasNewText, setHasNewText] = useState(false);
  const [isEmpty, setIsEmpty] = useState(false);
  const [isInText, setIsInText] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const isSaving = useRef(false);
  const problems = usePlanProblems(choice);

  const hasChanges =
    title !== props.title ||
    categoryId !== props.categoryId ||
    choice !== props.plan ||
    markdown !== written ||
    cover !== text.cover ||
    hasNewText;
  useConfirmDiscard(hasChanges, isSaved);

  useEffect(() => {
    if (!isSaved) return;
    onSaved(choice && { ...choice, plan: firstOf(choice, new Date()) });
    if (isDraft) return;
    if (choice && choice.reminder !== null && !problems.isReminderPast) void askForReminders();
    // Only when it's saved: the callback may be a new function each time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSaved]);

  /** Saves, or shows what has to be corrected first. Returns whether it was saved. */
  const saveText = (content: { markdown: string; firstLine: string }) => {
    const name = title.trim() || shortenTitle(content.firstLine);
    if (!name) {
      setIsEmpty(true);
      setMode('write');
      return false;
    }
    if (problems.error) {
      setMode('details');
      return false;
    }
    onSave(
      { title: name, categoryId, markdown: writeCover(content.markdown, cover) },
      choice && { ...choice, plan: firstOf(choice, new Date()) },
    );
    return true;
  };

  const readEditor = async () => {
    try {
      return await input.current?.getHTML();
    } catch (error) {
      console.error('Reading the text failed', error);
      return undefined;
    }
  };

  const openMode = async (next: Mode) => {
    if (next === 'preview' && markdown === undefined) {
      const html = await readEditor();
      if (html === undefined) {
        Alert.alert(t('common.failed.title'), t('own.preview.failed'));
        return;
      }
      setPreviewed(readRichText(html).markdown);
    }
    setMode(next);
  };

  const shown = markdown ?? previewed;
  const changePhoto = (place: PhotoPlace, photo: string | undefined) => {
    if (place === 'cover') setCover(photo);
    // The visual editor can't hold pictures between its words, so from here it is Markdown.
    else setMarkdown(writeTaskPhoto(shown, place, photo));
  };

  const save = async () => {
    // Ignores a second tap while the editor hands over its text, or before the screen closes.
    if (isSaving.current) return;
    isSaving.current = true;
    const html = markdown === undefined ? await readEditor() : undefined;
    let isDone = false;
    attempt(t, () => {
      if (markdown !== undefined) {
        const whole = restoreMiniApps(markdown, miniApps);
        isDone = saveText({ markdown: whole, firstLine: firstLineOf(whole) });
        return;
      }
      if (html === undefined) throw new Error('The editor gave no text');
      isDone = saveText(readRichText(html));
    });
    isSaving.current = isDone;
    if (isDone) setIsSaved(true);
  };

  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
      className="flex-1 bg-canvas"
    >
      <Stack.Screen
        options={{
          title: screenTitle,
          headerRight: () => <HeaderButton label={t('plan.save')} onPress={() => void save()} />,
        }}
      />
      <View className="px-gutter pb-2 pt-1">
        <SegmentedControl
          value={mode}
          onChange={(next) => void openMode(next)}
          options={[
            { value: 'write', label: t('editor.mode.write') },
            { value: 'preview', label: t('editor.mode.preview') },
            { value: 'details', label: t(choice ? 'own.mode.time' : 'editor.field.category') },
          ]}
        />
      </View>
      <View className="flex-1" style={{ paddingBottom: isKeyboardVisible ? 0 : insets.bottom }}>
        {/* Hidden, not removed: the editor holds the text. */}
        <View className="flex-1" style={mode === 'write' ? undefined : { display: 'none' }}>
          <TextInput
            autoFocus={!props.title}
            value={title}
            onChangeText={(value) => {
              setTitle(value);
              setIsEmpty(false);
            }}
            onSubmitEditing={() => input.current?.focus()}
            submitBehavior="submit"
            returnKeyType="next"
            placeholder={t('editor.field.title')}
            accessibilityLabel={t('editor.field.title')}
            placeholderTextColor={colors['ink-muted']}
            selectionColor={colors.accent}
            className="min-h-touch px-gutter pt-3 text-title font-semibold text-ink"
          />
          {isEmpty ? (
            <Text variant="label" tone="danger" accessibilityRole="alert" className="px-gutter">
              {t('own.error.empty')}
            </Text>
          ) : null}
          {/* Makes room for the text while typing it, which large text and the keyboard need. */}
          {choice && !(isInText && isKeyboardVisible) ? (
            <PlanSummary
              choice={choice}
              isReminderPast={problems.isReminderPast}
              onPress={() => setMode('details')}
            >
              {onChooseTemplate && !hasChanges ? (
                <Chip
                  label={t('own.fromLibrary')}
                  selected={false}
                  onPress={onChooseTemplate}
                  icon={<Ionicons name="library-outline" size={16} color={colors.accent} />}
                />
              ) : null}
              {onPlanWithAi && !hasChanges ? (
                <Chip
                  label={t('ai.title')}
                  selected={false}
                  onPress={onPlanWithAi}
                  icon={<Ionicons name="sparkles-outline" size={16} color={colors.accent} />}
                />
              ) : null}
            </PlanSummary>
          ) : null}
          {'html' in text && markdown === undefined ? (
            <RichTextInput
              inputRef={input}
              defaultValue={text.html}
              label={t('own.text')}
              placeholder={t('own.text.placeholder')}
              onType={() => setIsEmpty(false)}
              onFirstChange={() => setHasNewText(true)}
              onFocusChange={setIsInText}
            />
          ) : (
            <>
              {isKeyboardVisible ? null : (
                <Text variant="detail" className="px-gutter pt-2">
                  {t('own.markdown.hint')}
                  {miniApps.length > 0 ? ` ${t('miniApp.editHint')}` : ''}
                </Text>
              )}
              <MarkdownInput
                startsAtTop
                value={markdown ?? ''}
                onChange={(value) => {
                  setMarkdown(value);
                  setIsEmpty(false);
                }}
                onFocusChange={setIsInText}
              />
            </>
          )}
        </View>
        {mode === 'preview' ? (
          <PlanScrollView contentContainerClassName="gap-4 px-gutter py-5">
            <PhotoEditing cover={cover} onChange={changePhoto}>
              {title ? (
                <Text variant="display" accessibilityRole="header">
                  {title}
                </Text>
              ) : null}
              {shown.trim() ? (
                <MarkdownView source={restoreMiniApps(shown, miniApps)} title={title} />
              ) : (
                <Text tone="muted">{t('editor.preview.empty')}</Text>
              )}
            </PhotoEditing>
          </PlanScrollView>
        ) : null}
        {mode === 'details' ? (
          <ScrollView contentContainerClassName="gap-6 px-gutter py-5">
            {choice ? <PlanFields {...choice} onChange={setChoice} /> : null}
            <CategoryPicker value={categoryId} onChange={setCategoryId} />
          </ScrollView>
        ) : null}
      </View>
    </KeyboardAvoidingView>
  );
}

type PlanSummaryProps = {
  choice: PlanChoice;
  isReminderPast: boolean;
  onPress: () => void;
  children: ReactNode;
};

/** The chosen time and reminder, and what they overlap, while writing. */
function PlanSummary({ choice, isReminderPast, onPress, children }: PlanSummaryProps) {
  const { reminder, repeat } = choice;
  const { t, language } = useI18n();
  const colors = useThemeColors();
  const { now, describeDay, describeTimes } = useDescribePlan();
  const plan = firstOf(choice, now);
  const overlaps = useOverlaps({ plan, repeat });

  return (
    <View className="gap-2 px-gutter py-2">
      <View className="flex-row flex-wrap gap-2">
        <Chip
          label={`${describeDay(dateOf(plan.start))}, ${describeTimes(plan)}`}
          selected={false}
          onPress={onPress}
          icon={<Ionicons name="calendar-outline" size={16} color={colors.accent} />}
        />
        {repeat ? (
          <Chip
            label={describeRepeat(repeat, {
              t,
              language,
              today: dateOf(toWallTime(now, plan.timeZone)),
            })}
            selected={false}
            onPress={onPress}
            icon={<Ionicons name="repeat" size={16} color={colors.accent} />}
          />
        ) : null}
        <Chip
          label={reminder === null ? t('own.noReminder') : describeReminder(reminder, t)}
          selected={false}
          onPress={onPress}
          icon={
            <Ionicons
              name={reminder === null ? 'notifications-off-outline' : 'notifications-outline'}
              size={16}
              color={colors.accent}
            />
          }
        />
        {isEventChoice(choice) ? (
          <Chip
            label={t('event.title')}
            selected={false}
            onPress={onPress}
            icon={<Ionicons name="star-outline" size={16} color={colors.accent} />}
          />
        ) : null}
        {children}
      </View>
      {isReminderPast ? (
        <Text variant="label" tone="danger" accessibilityLiveRegion="polite">
          {t('reminder.past')}
        </Text>
      ) : null}
      {overlaps.length > 0 ? (
        <Text variant="label" tone="danger" numberOfLines={2} accessibilityLiveRegion="polite">
          {`${t('plan.overlaps')} ${overlaps.map(({ activity }) => activity.title).join(', ')}`}
        </Text>
      ) : null}
    </View>
  );
}
