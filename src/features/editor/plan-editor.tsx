import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useFocusEffect } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, ScrollView, TextInput, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Button } from '@/components/ui/button';
import { BottomBar } from '@/components/ui/bottom-bar';
import { HeaderButton } from '@/components/ui/header-button';
import { IconButton } from '@/components/ui/icon-button';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import type { OwnContent } from '@/db/repositories/activity-repository';
import { firstOf, type PlanChoice, type PlanTarget } from '@/features/activities/plan';
import { withSuggestedReminder } from '@/features/activities/plan-problems';
import { PlanSheet, sheetWithProblem, type PlanSheetKind } from '@/features/activities/plan-sheet';
import { usePlanProblems } from '@/features/activities/time-fields';
import { useDescribePlan } from '@/features/activities/use-describe-plan';
import { shortenTitle } from '@/features/activities/shorten-title';
import {
  changeBlock,
  changeRow,
  isEmptyRow,
  newId,
  newRow,
  type Block,
  type Row,
  type TasksBlock,
} from '@/features/markdown/blocks/block';
import { readDoc } from '@/features/markdown/blocks/read-blocks';
import { firstLineOf } from '@/features/markdown/first-line';
import { MarkdownInput } from '@/features/markdown/markdown-input';
import { hideMiniApps, restoreMiniApps, type MiniApp } from '@/features/markdown/mini-app';
import type { OnlinePart } from '@/features/markdown/online-part';
import { FULL_WIDTH } from '@/features/markdown/photo-look';
import { splitCover } from '@/features/markdown/photo-text';
import { CoverField } from '@/features/photos/cover';
import { PhotoPicker } from '@/features/photos/photo-picker';
import { askForReminders } from '@/features/reminders/reminder-store';
import { isSameChoice, type CategoryChoice } from '@/features/templates/category-choice';
import { CategoryPicker } from '@/features/templates/category-picker';
import { useConfirmDiscard } from '@/hooks/use-confirm-discard';
import { useKeyboardVisible } from '@/hooks/use-keyboard-visible';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';

import { AddSheet, ToolSheet, type Addition } from './add-sheet';
import { BlockTools } from './block-tools';
import { BlockView, LineWords, type BlockActions } from './block-view';
import { describeBlock } from './describe-block';
import {
  beginHistory,
  changeBlocks,
  changeDraft,
  insertBelow,
  makeBlock,
  markdownOf,
  moveItem,
  replaceBlock,
  settleBlock,
  undo,
  withoutEmptyNutrients,
  type Draft,
  takeCover,
  textOf,
} from './editor-state';
import { MoreSheet } from './more-sheet';
import { PlanChips } from './plan-chips';
import { AppSheet, FactsSheet, NutritionSheet, OnlineSheet, RowSheet } from './sheets';
import { Grip, Sorter } from './sorter';
import { StartOptions, TitledOptions } from './start-options';
import type { ActiveText } from './text-fields';
import { ingredientsOf, type Tool } from './tool-list';

/** What the user changed. What is empty stays as it is. */
export type EditedPlan = { content?: OwnContent; choice?: PlanChoice };

type PlanEditorProps = {
  screenTitle: string;
  title: string;
  categories: CategoryChoice;
  /** With its cover and with the ticks as they are now. */
  markdown: string;
  /** Empty if the time can't be changed, for example because the activity has begun. */
  plan?: PlanChoice;
  target?: PlanTarget;
  /** The activity being changed. Empty for a new one, which is always saved whole. */
  activityId?: string;
  /** The repeat being changed. */
  seriesId?: string;
  onSave: (edited: EditedPlan) => void;
  /** Runs once the screen may close. */
  onSaved: (choice: PlanChoice | undefined) => void;
  /** Saving only hands the activity to another screen, which plans it. */
  isDraft?: boolean;
  /** Opens on the time, for example because it has to be corrected. */
  startsOnPlan?: boolean;
  /** Other ways to begin. The page is then as simple as possible, for a new activity. */
  start?: {
    onChooseTemplate: () => void;
    /** With what the user typed, and the time if they chose one. */
    onPlanWithAi: (title: string, choice: PlanChoice | undefined) => void;
  };
};

/** What is open above the page. */
type Opened =
  | { kind: PlanSheetKind | 'category'; isFromMore?: boolean }
  | { kind: 'more' | 'add' }
  | { kind: 'tool'; tool: Tool }
  | { kind: 'online'; part: OnlinePart['kind'] }
  | { kind: 'block'; id: string }
  | { kind: 'row'; id: string; rowId: string; isNew: boolean };

/** What a picture is for. */
type PhotoPlace =
  | { kind: 'cover' | 'new' }
  | { kind: 'block'; id: string }
  | { kind: 'row'; id: string; rowId: string };

/** The text as a file has it, for those who like that. */
type Written = { text: string; miniApps: MiniApp[] };

function draftOf(props: PlanEditorProps): Draft {
  const { cover, text } = splitCover(props.markdown);
  return takeCover({
    title: props.title,
    categories: props.categories,
    cover,
    doc: readDoc(text, props.title),
    choice: props.plan,
  });
}

/** Makes and changes a plan part by part, without Markdown signs. What it saves is Markdown. */
export function PlanEditor(props: PlanEditorProps) {
  const { screenTitle, activityId, seriesId, target = 'activity', isDraft, onSaved, start } = props;
  const { t } = useI18n();
  const headerHeight = useHeaderHeight();
  const colors = useThemeColors();
  const isTyping = useKeyboardVisible();

  const [initial] = useState(() => draftOf(props));
  const [history, setHistory] = useState(() => beginHistory(initial));
  const [selectedId, setSelectedId] = useState<string>();
  const [active, setActive] = useState<ActiveText>();
  /** The formatted text that has the cursor. */
  const typing = useRef<ActiveText>(undefined);
  const [opened, setOpened] = useState<Opened | undefined>(
    props.startsOnPlan ? { kind: sheetWithProblem(props.plan) } : undefined,
  );
  const [place, setPlace] = useState<PhotoPlace>();
  const [written, setWritten] = useState<Written>();
  const [isEmpty, setIsEmpty] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const isSaving = useRef(false);
  /** Another way to begin was chosen. That screen may close this one without a question. */
  const [isLeft, setIsLeft] = useState(false);
  /** The user wants to fill the page by hand, so the other ways to begin are gone. */
  const [isByHand, setIsByHand] = useState(false);
  const titleField = useRef<TextInput>(null);
  useFocusEffect(useCallback(() => setIsLeft(false), []));

  const { now, undos } = history;
  const { title, categories, cover, doc } = now;
  const { now: moment } = useDescribePlan();
  const { blocks } = doc;
  const offersStart = start !== undefined && !isByHand && blocks.length === 0;
  const isNew = activityId === undefined;
  const choice = useMemo(
    () => now.choice && withSuggestedReminder(now.choice, moment),
    [now.choice, moment],
  );
  const hasNewTime = now.choice !== initial.choice;
  const problems = usePlanProblems(choice);

  /** The parts, or the text as a file if that is open. */
  const markdownNow = useCallback(
    (draft: Draft, name: string) =>
      markdownOf(
        written
          ? { ...draft, doc: readDoc(restoreMiniApps(written.text, written.miniApps), draft.title) }
          : draft,
        name,
      ),
    [written],
  );
  const [initialMarkdown] = useState(() => markdownOf(initial, initial.title));
  const markdown = useMemo(() => markdownNow(now, now.title), [markdownNow, now]);
  const hasNewContent =
    title !== initial.title ||
    !isSameChoice(categories, initial.categories) ||
    markdown !== initialMarkdown;
  const hasChanges = hasNewContent || hasNewTime;
  useConfirmDiscard(hasChanges, isSaved || isLeft);
  // An activity of an AI's answer can be right as it is.
  const canSave = start
    ? title.trim() !== '' || firstLineOf(markdownNow(now, '')) !== ''
    : isDraft || hasChanges;

  const change = useCallback((next: (draft: Draft) => Draft, topic?: string) => {
    setHistory((before) => changeDraft(before, next, topic));
    setIsEmpty(false);
  }, []);

  // Where each part is, to show one that was added or moved.
  const scroll = useRef<ScrollView>(null);
  const places = useRef(new Map<string, number>());
  const listTop = useRef(0);
  const shownNext = useRef<string>(undefined);
  const showBlock = (id: string) => {
    const top = places.current.get(id);
    if (top === undefined) return;
    scroll.current?.scrollTo({ y: Math.max(0, listTop.current + top - 120), animated: true });
  };

  /**
   * Takes the cursor out of every field. Without this, Android gives it to another field when the
   * one that has it goes away.
   */
  const leaveText = useCallback(() => {
    typing.current?.input.current?.blur();
    // The field may be gone before it can tell.
    typing.current = undefined;
    setActive(undefined);
  }, []);
  const leaveFields = useCallback(() => {
    leaveText();
    Keyboard.dismiss();
  }, [leaveText]);

  /** Leaves the selected part, whose text is read again, for another one or none. */
  const select = useCallback(
    (id: string | undefined) => {
      // Formatted text is only a field while it is selected.
      leaveText();
      setSelectedId((before) => {
        if (before !== undefined && before !== id) {
          setHistory((state) =>
            // Part of the same step as the typing.
            changeDraft(
              state,
              (draft) => changeBlocks(draft, (all) => settleBlock(all, before)),
              state.topic,
            ),
          );
        }
        return id;
      });
    },
    [leaveText],
  );

  const actions = useMemo<BlockActions>(
    () => ({
      change: (next, topic) => change((draft) => changeBlocks(draft, next), topic),
      select,
      pick: (id) => {
        leaveFields();
        select(id);
      },
      open: (id) => {
        leaveFields();
        select(id);
        setOpened({ kind: 'block', id });
      },
      openRow: (id, rowId) => {
        leaveFields();
        select(id);
        setOpened({ kind: 'row', id, rowId, isNew: false });
      },
      addRow: (id) => {
        const row = newRow();
        leaveFields();
        select(id);
        change((draft) =>
          changeBlocks(draft, (all) =>
            all.map((block) =>
              block.id === id && block.kind === 'tasks'
                ? changeBlock(block, { rows: [...block.rows, row] })
                : block,
            ),
          ),
        );
        setOpened({ kind: 'row', id, rowId: row.id, isNew: true });
      },
      activate: (text) => {
        typing.current = text;
        setActive(text);
      },
    }),
    [change, leaveFields, select],
  );

  /** Changes with the same `key` are undone together. */
  const changeChoice = (changed: PlanChoice, key?: PlanSheetKind) =>
    change(
      (draft) => ({
        ...draft,
        // From now on it is the user's own.
        choice:
          changed.reminder === choice?.reminder && changed.isAlarm === choice?.isAlarm
            ? changed
            : { ...changed, suggestsReminder: undefined },
      }),
      key,
    );

  /** Opens something above the page. */
  const openSheet = (sheet: Opened) => {
    leaveFields();
    setOpened(sheet);
  };

  const showSoon = (id: string | undefined) => {
    leaveFields();
    select(id);
    // Its new place is only known once it is drawn.
    shownNext.current = id;
  };

  const add = (block: Block) => {
    change((draft) => changeBlocks(draft, (all) => insertBelow(all, selectedId, block)));
    showSoon(block.id);
  };

  const choose = (addition: Addition) => {
    setOpened(undefined);
    switch (addition.kind) {
      case 'photo':
        setPlace({ kind: 'new' });
        return;
      case 'online':
        setOpened({ kind: 'online', part: addition.part });
        return;
      case 'tool':
        setOpened({ kind: 'tool', tool: addition.tool });
        return;
    }
    const block = makeBlock(addition.kind, {
      steps: t('editor.new.steps'),
      items: t('editor.new.items'),
      nutrition: t('editor.new.nutrition'),
      energy: t('editor.new.energy'),
      protein: t('editor.new.protein'),
      carbs: t('editor.new.carbs'),
      fat: t('editor.new.fat'),
      facts: [t('editor.new.fact.time'), t('editor.new.fact.level')],
      columns: [t('editor.new.column', { number: 1 }), t('editor.new.column', { number: 2 })],
    });
    add(block);
    const [row] = block.kind === 'tasks' ? block.rows : [];
    if (row) setOpened({ kind: 'row', id: block.id, rowId: row.id, isNew: true });
    else if (block.kind === 'facts' || (block.kind === 'table' && block.isNutrition)) {
      setOpened({ kind: 'block', id: block.id });
    }
  };

  const changeRows = (
    id: string,
    next: (rows: Row[], block: TasksBlock) => Row[],
    topic?: string,
  ) =>
    actions.change(
      (all) =>
        all.flatMap((block): Block[] => {
          if (block.id !== id || block.kind !== 'tasks') return [block];
          const rows = next(block.rows, block);
          // Without rows, a list with no name has nothing left.
          if (rows.length === 0 && !block.title) return [];
          const isSame =
            rows.length === block.rows.length &&
            rows.every((row, index) => row === block.rows[index]);
          return isSame ? [block] : [changeBlock(block, { rows })];
        }),
      topic,
    );

  const askForPhoto = (asked: PhotoPlace) => {
    leaveFields();
    setPlace(asked);
  };

  const pickPhoto = (photo: string | undefined) => {
    if (!place) return;
    if (place.kind === 'cover') change((draft) => ({ ...draft, cover: photo }));
    else if (place.kind === 'row') {
      changeRows(place.id, (rows) =>
        rows.map((row) => (row.id === place.rowId ? changeRow(row, { photo }) : row)),
      );
    } else if (place.kind === 'block') {
      actions.change((all) =>
        photo
          ? all.map((block) =>
              block.id === place.id && block.kind === 'photo'
                ? changeBlock(block, { url: `photo:${photo}` })
                : block,
            )
          : replaceBlock(all, place.id, []),
      );
    } else if (photo) {
      add({
        id: newId(),
        kind: 'photo',
        url: `photo:${photo}`,
        alt: '',
        width: FULL_WIDTH,
        side: 'center',
        text: '',
      });
    }
  };

  const openWritten = () => {
    leaveFields();
    select(undefined);
    const { text, miniApps } = hideMiniApps(textOf(now, now.title));
    setWritten({ text, miniApps });
  };
  const closeWritten = () => {
    if (!written) return;
    const text = restoreMiniApps(written.text, written.miniApps);
    if (text !== textOf(now, now.title)) {
      change((draft) => ({ ...draft, doc: readDoc(text, draft.title) }));
    }
    setWritten(undefined);
  };

  const leave = () => {
    leaveFields();
    setIsLeft(true);
  };
  const planWithAi = () => {
    leave();
    start?.onPlanWithAi(title.trim(), hasNewTime ? choice : undefined);
  };
  const addStep = () => choose({ kind: 'steps' });

  const save = () => {
    // Ignores a second tap before the screen closes.
    if (isSaving.current) return;
    const settled = selectedId ? changeBlocks(now, (all) => settleBlock(all, selectedId)) : now;
    const name = title.trim() || shortenTitle(firstLineOf(markdownNow(settled, '')));
    if (!name) {
      setIsEmpty(true);
      scroll.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    // Only the text of an overdue activity can still be changed.
    if (problems.error && (isNew || hasNewTime)) {
      setOpened({ kind: sheetWithProblem(choice) });
      return;
    }
    const planned = choice && { ...choice, plan: firstOf(choice, new Date()) };
    isSaving.current = attempt(t, () => {
      const { categoryId, moreCategories } = categories;
      const text = markdownNow(settled, name);
      const content = { title: name, categoryId, moreCategories, markdown: text };
      props.onSave({
        content: isNew || hasNewContent || name !== initial.title ? content : undefined,
        choice: isNew || hasNewTime ? planned : undefined,
      });
    });
    if (isSaving.current) setIsSaved(true);
  };

  useEffect(() => {
    if (!isSaved) return;
    onSaved(choice && { ...choice, plan: firstOf(choice, new Date()) });
    if (isDraft || !(isNew || hasNewTime)) return;
    if (choice && choice.reminder !== null && !problems.isReminderPast) void askForReminders();
    // Only when it's saved: the callback may be a new function each time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSaved]);

  const selected = blocks.find(({ id }) => id === selectedId);
  const dragLines = () =>
    blocks.map((block) => {
      const { icon, name, words } = describeBlock(block);
      return (
        <LineWords
          key={block.id}
          icon={<Ionicons name={icon} size={20} color={colors.accent} />}
          words={words || t(name)}
        />
      );
    });

  const header = (
    <Stack.Screen
      options={{
        title: screenTitle,
        headerRight:
          history.past.length > 0 && !written
            ? () => (
                <IconButton
                  icon="arrow-undo"
                  label={t('editor.undo')}
                  onPress={() => {
                    leaveFields();
                    setSelectedId(undefined);
                    setHistory(undo);
                  }}
                />
              )
            : undefined,
      }}
    />
  );

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardAvoidingView
        behavior="padding"
        keyboardVerticalOffset={headerHeight}
        className="flex-1 bg-canvas"
      >
        {header}
        {written ? (
          <>
            <View className="flex-row items-center gap-3 px-gutter">
              <Text variant="detail" className="flex-1">
                {t('own.markdown.hint')}
                {written.miniApps.length > 0 ? ` ${t('miniApp.editHint')}` : ''}
              </Text>
              <HeaderButton label={t('editor.done')} onPress={closeWritten} />
            </View>
            <MarkdownInput
              startsAtTop
              value={written.text}
              onChange={(text) => setWritten({ ...written, text })}
            />
          </>
        ) : (
          <Sorter>
            <ScrollView
              ref={scroll}
              keyboardShouldPersistTaps="handled"
              contentContainerClassName="gap-4 pb-24 pt-2"
            >
              <View className="gap-3 px-gutter">
                {cover ? (
                  <CoverField photo={cover} onPress={() => askForPhoto({ kind: 'cover' })} />
                ) : null}
                <TextInput
                  ref={titleField}
                  multiline
                  submitBehavior="blurAndSubmit"
                  value={title}
                  onChangeText={(text) =>
                    change((draft) => ({ ...draft, title: text.replace(/\n/g, ' ') }), 'title')
                  }
                  onFocus={() => select(undefined)}
                  placeholder={t(start ? 'own.ask' : 'editor.field.title')}
                  accessibilityLabel={t(start ? 'own.ask' : 'editor.field.title')}
                  placeholderTextColor={colors['ink-muted']}
                  selectionColor={colors.accent}
                  className="min-h-touch py-1 text-heading font-semibold text-ink"
                />
                {isEmpty ? (
                  <Text variant="label" tone="danger" accessibilityRole="alert">
                    {t('own.error.empty')}
                  </Text>
                ) : null}
                <PlanChips
                  {...{ choice, categories, activityId, seriesId }}
                  isNew={start !== undefined}
                  isReminderPast={problems.isReminderPast && (isNew || hasNewTime)}
                  onChange={(changed) => changeChoice(changed)}
                  onOpen={(kind) => openSheet({ kind })}
                />
              </View>
              {offersStart ? (
                title.trim() ? (
                  <TitledOptions onPlanWithAi={planWithAi} onAddStep={addStep} />
                ) : (
                  <StartOptions
                    onPlanWithAi={planWithAi}
                    onChooseTemplate={() => {
                      leave();
                      start.onChooseTemplate();
                    }}
                    onStartBlank={() => {
                      setIsByHand(true);
                      titleField.current?.focus();
                    }}
                  />
                )
              ) : null}
              <View
                className="gap-1 pl-gutter"
                onLayout={({ nativeEvent }) => {
                  listTop.current = nativeEvent.layout.y;
                }}
              >
                {blocks.length === 0 && !offersStart ? (
                  <Text tone="muted" className="pr-gutter">
                    {t('editor.empty')}
                  </Text>
                ) : null}
                {blocks.map((block, index) => {
                  const { name, words } = describeBlock(block);
                  const isSelected = block.id === selectedId;
                  return (
                    <View
                      // Fields keep their own text, so they begin again after undoing.
                      key={`${block.id}/${undos}`}
                      onLayout={({ nativeEvent }) => {
                        places.current.set(block.id, nativeEvent.layout.y);
                        if (shownNext.current !== block.id) return;
                        shownNext.current = undefined;
                        showBlock(block.id);
                      }}
                      className="flex-row"
                    >
                      <View
                        className={`-ml-2 flex-1 rounded-tile border p-2 ${
                          isSelected ? 'border-accent' : 'border-transparent'
                        }`}
                      >
                        <BlockView block={block} isSelected={isSelected} actions={actions} />
                      </View>
                      <Grip
                        label={t('editor.moveOrChange', { part: words || t(name) })}
                        onPress={() => actions.pick(block.id)}
                        sorting={() => ({
                          from: index,
                          lines: dragLines(),
                          onDrop: (to) => {
                            actions.change((all) => moveItem(all, index, to));
                            showSoon(block.id);
                          },
                        })}
                      />
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          </Sorter>
        )}
        {written || (offersStart && !title.trim()) ? null : (
          <BottomBar isAboveKeyboard={isTyping}>
            {selected ? (
              <BlockTools
                block={selected}
                blocks={blocks}
                active={active}
                actions={actions}
                onAdd={() => openSheet({ kind: 'add' })}
                onAskForPhoto={() => askForPhoto({ kind: 'block', id: selected.id })}
                onSelect={showSoon}
              />
            ) : (
              <View className="flex-row items-center gap-3">
                <View style={{ flex: 2 }}>
                  <Button
                    label={t('editor.add')}
                    icon="add"
                    variant="secondary"
                    onPress={() => openSheet({ kind: 'add' })}
                  />
                </View>
                <View style={{ flex: 3 }}>
                  <Button label={t('plan.save')} disabled={!canSave} onPress={save} />
                </View>
              </View>
            )}
          </BottomBar>
        )}
      </KeyboardAvoidingView>
      {renderSheet()}
      {place ? (
        <PhotoPicker
          title={t(place.kind === 'cover' ? 'photo.cover' : 'photo.title')}
          size={place.kind === 'row' ? 'task' : 'cover'}
          hasPhoto={hasPhotoAt(place)}
          onPick={pickPhoto}
          onClose={() => setPlace(undefined)}
        />
      ) : null}
    </GestureHandlerRootView>
  );

  function rowAt(id: string, rowId: string) {
    const block = blocks.find((other) => other.id === id);
    if (block?.kind !== 'tasks') return undefined;
    const row = block.rows.find((other) => other.id === rowId);
    return row && { block, row };
  }

  function hasPhotoAt(asked: PhotoPlace): boolean {
    if (asked.kind === 'cover') return cover !== undefined;
    if (asked.kind === 'row') return rowAt(asked.id, asked.rowId)?.row.photo !== undefined;
    return asked.kind === 'block';
  }

  function renderSheet() {
    const close = () => setOpened(undefined);
    /** Also leaves the part, so that "Save" is back in the place of its tools. */
    const closePart = () => {
      close();
      select(undefined);
    };
    /** Back to "More", if that is where it was opened. */
    const back = () => setOpened(opened && 'isFromMore' in opened ? { kind: 'more' } : undefined);
    switch (opened?.kind) {
      case undefined:
        return null;
      case 'time':
      case 'repeat':
      case 'reminder': {
        const { kind } = opened;
        return choice ? (
          <PlanSheet
            kind={kind}
            {...{ choice, target, activityId, seriesId }}
            onChange={(changed) => changeChoice(changed, kind)}
            onClose={back}
          />
        ) : null;
      }
      case 'more':
        return (
          <MoreSheet
            {...{ choice, target, categories }}
            onChange={(changed) => changeChoice(changed)}
            onOpen={(kind) => setOpened({ kind, isFromMore: true })}
            onOpenCover={() => {
              close();
              askForPhoto({ kind: 'cover' });
            }}
            onOpenText={() => {
              close();
              openWritten();
            }}
            onClose={close}
          />
        );
      case 'category':
        return (
          <Sheet title={t('editor.field.category')} onClose={back}>
            <CategoryPicker
              value={categories}
              onChange={(picked) => change((draft) => ({ ...draft, categories: picked }))}
            />
          </Sheet>
        );
      case 'add':
        return <AddSheet onChoose={choose} onClose={close} />;
      case 'tool':
        return (
          <ToolSheet
            tool={opened.tool}
            ingredients={ingredientsOf(
              blocks.filter((block): block is TasksBlock => block.kind === 'tasks'),
            )}
            onAdd={(miniApp) => add({ id: newId(), kind: 'app', ...miniApp })}
            onClose={close}
          />
        );
      case 'online':
        return (
          <OnlineSheet
            kind={opened.part}
            onSave={(part) => add({ id: newId(), kind: 'online', part })}
            onClose={close}
          />
        );
      case 'block':
        return renderBlockSheet(opened.id, closePart);
      case 'row': {
        const { id, rowId } = opened;
        const found = rowAt(id, rowId);
        if (!found) return null;
        const { block, row } = found;
        return (
          <RowSheet
            key={rowId}
            list={block.list}
            row={row}
            hasDetails={block.rows.some(({ detail }) => detail !== '')}
            isNew={opened.isNew}
            onChange={(changed) =>
              changeRows(
                id,
                (rows) => rows.map((other) => (other.id === rowId ? changed : other)),
                `row ${rowId}`,
              )
            }
            onAskForPhoto={() => setPlace({ kind: 'row', id, rowId })}
            onCopy={() => {
              changeRows(id, (rows) =>
                rows.flatMap((other) =>
                  other.id === rowId ? [other, { ...other, id: newId() }] : [other],
                ),
              );
              closePart();
            }}
            onDelete={() => {
              changeRows(id, (rows) => rows.filter((other) => other.id !== rowId));
              closePart();
            }}
            onClose={() => {
              // One that was added and left empty goes away again.
              if (isEmptyRow(row)) {
                changeRows(
                  id,
                  (rows) => rows.filter((other) => other.id !== rowId),
                  `row ${rowId}`,
                );
              }
              closePart();
            }}
          />
        );
      }
    }
  }

  function renderBlockSheet(id: string, close: () => void) {
    const block = blocks.find((other) => other.id === id);
    const set = (changed: Block) =>
      actions.change((all) => replaceBlock(all, id, [changed]), `sheet ${id}`);
    switch (block?.kind) {
      case 'facts':
        return (
          <FactsSheet
            block={block}
            onChange={set}
            onClose={() => {
              const facts = block.facts.filter((fact) => fact.trim());
              if (facts.length === 0)
                actions.change((all) => replaceBlock(all, id, []), `sheet ${id}`);
              else if (facts.length !== block.facts.length) set(changeBlock(block, { facts }));
              close();
            }}
          />
        );
      case 'table':
        return (
          <NutritionSheet
            block={block}
            onChange={set}
            onClose={() => {
              const kept = withoutEmptyNutrients(block);
              if (kept !== block) set(kept);
              close();
            }}
          />
        );
      case 'online':
        return (
          <OnlineSheet
            kind={block.part.kind}
            block={block}
            onSave={(part) => set(changeBlock(block, { part }))}
            onClose={close}
          />
        );
      case 'app':
        return <AppSheet block={block} onChange={set} onClose={close} />;
      default:
        return null;
    }
  }
}
