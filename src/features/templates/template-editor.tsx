import { Stack, useRouter } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Alert, KeyboardAvoidingView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HeaderButton } from '@/components/ui/header-button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Text } from '@/components/ui/text';
import type { Template, TemplateInput } from '@/db/repositories/template-repository';
import { MarkdownInput } from '@/features/markdown/markdown-input';
import { MarkdownView } from '@/features/markdown/markdown-view';
import { PlanScrollView } from '@/features/markdown/plan-scroll-view';
import type { PhotoPlace } from '@/features/markdown/photo-edit-context';
import { splitCover, writeCover, writeTaskPhoto } from '@/features/markdown/photo-text';
import { takeAskedPictures } from '@/features/photos/asked-pictures';
import { PhotoEditing } from '@/features/photos/photo-editing';
import {
  askForPictures,
  startMakingPictures,
  useWantsPictures,
} from '@/features/photos/picture-store';
import { useConfirmDiscard } from '@/hooks/use-confirm-discard';
import { useKeyboardVisible } from '@/hooks/use-keyboard-visible';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';

import { AiAssistantPanel } from './ai-assistant-panel';
import { buildAiPrompt } from './ai-prompt';
import { TemplateDetailsForm } from './template-details-form';
import {
  applyPaste,
  EMPTY_DRAFT,
  isSameDraft,
  toDraft,
  validateDraft,
  type DraftErrors,
} from './template-draft';
import { templateRepository } from './template-store';
import { findCategoryId, useCategories } from './use-categories';

type Mode = 'details' | 'write' | 'preview';

type TemplateEditorProps = {
  template?: Template;
  /** A new template from a file. The notes say what wasn't clear in it. */
  imported?: { id?: string; input: TemplateInput; notes: ReactNode };
};

/** Creates a template, or edits the one given. */
export function TemplateEditor({ template, imported }: TemplateEditorProps) {
  const { t, language } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const isKeyboardVisible = useKeyboardVisible();
  const { categories } = useCategories();
  const wantsPictures = useWantsPictures();

  const [initialDraft] = useState(() => (template ? toDraft(template) : EMPTY_DRAFT));
  const [draft, setDraft] = useState(() => (imported ? toDraft(imported.input) : initialDraft));
  const [mode, setMode] = useState<Mode>('details');
  const [errors, setErrors] = useState<DraftErrors>({});
  const [pasteNotice, setPasteNotice] = useState<'done' | 'invalid'>();
  const [savedId, setSavedId] = useState<string>();

  useConfirmDiscard(!isSameDraft(draft, initialDraft), savedId !== undefined);

  useEffect(() => {
    if (savedId === undefined) return;
    if (template) router.back();
    else router.replace({ pathname: '/template/[id]', params: { id: savedId } });
  }, [savedId, template, router]);

  const save = () => {
    const result = validateDraft(draft);
    if (!result.ok) {
      setErrors(result.errors);
      setMode('details');
      return;
    }
    attempt(t, () => {
      if (template) {
        templateRepository.update(template.id, result.input);
        setSavedId(template.id);
      } else {
        const added = { id: imported?.id, input: result.input };
        setSavedId(templateRepository.import({ add: [added], update: [] })[0]);
      }
      startMakingPictures();
    });
  };

  const paste = (text: string) => {
    const replace = () => {
      const result = applyPaste(draft, text, (name) => findCategoryId(categories, name));
      const { markdown, pictures } = takeAskedPictures(result.draft.markdown, wantsPictures);
      askForPictures(pictures);
      setDraft({ ...result.draft, markdown });
      setErrors({});
      setPasteNotice(result.frontMatterIsInvalid ? 'invalid' : 'done');
    };
    if (!draft.markdown.trim()) return replace();
    Alert.alert(t('editor.replace.title'), t('editor.replace.body'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('editor.replace.confirm'), style: 'destructive', onPress: replace },
    ]);
  };

  const { cover, text } = splitCover(draft.markdown);
  const changePhoto = (place: PhotoPlace, photo: string | undefined) =>
    setDraft((current) => ({
      ...current,
      markdown:
        place === 'cover'
          ? writeCover(current.markdown, photo)
          : writeTaskPhoto(current.markdown, place, photo),
    }));

  const categoryIds = categories.map((category) => category.id);
  const prompt = buildAiPrompt({
    language,
    categoryId: draft.categoryId,
    categoryIds,
    hasPictures: wantsPictures,
  });

  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
      className="flex-1 bg-canvas"
    >
      <Stack.Screen
        options={{
          title: t(template ? 'editor.title.edit' : 'editor.title.new'),
          headerRight: () => <HeaderButton label={t('editor.save')} onPress={save} />,
        }}
      />
      <View className="px-gutter pb-2 pt-1">
        <SegmentedControl
          value={mode}
          onChange={setMode}
          options={[
            { value: 'details', label: t('editor.mode.details') },
            { value: 'write', label: t('editor.mode.write') },
            { value: 'preview', label: t('editor.mode.preview') },
          ]}
        />
      </View>
      <View className="flex-1" style={{ paddingBottom: isKeyboardVisible ? 0 : insets.bottom }}>
        {mode === 'details' ? (
          <TemplateDetailsForm
            draft={draft}
            errors={errors}
            onChange={(changes) => {
              setDraft((current) => ({ ...current, ...changes }));
              setErrors({});
            }}
          >
            {imported ? (
              <View className="gap-2">
                <Text variant="label" tone="accent">
                  {t('import.check')}
                </Text>
                {imported.notes}
              </View>
            ) : (
              <AiAssistantPanel prompt={prompt} onPaste={paste} />
            )}
            {pasteNotice ? (
              <Text
                variant="label"
                accessibilityRole="alert"
                tone={pasteNotice === 'invalid' ? 'danger' : 'accent'}
              >
                {t(`editor.paste.${pasteNotice}`)}
              </Text>
            ) : null}
          </TemplateDetailsForm>
        ) : null}
        {mode === 'write' ? (
          <MarkdownInput
            value={draft.markdown}
            onChange={(markdown) => setDraft((current) => ({ ...current, markdown }))}
          />
        ) : null}
        {mode === 'preview' ? (
          <PlanScrollView contentContainerClassName="gap-4 px-gutter py-5">
            <PhotoEditing cover={cover} onChange={changePhoto}>
              {text.trim() ? (
                <MarkdownView source={text} />
              ) : (
                <Text tone="muted">{t('editor.preview.empty')}</Text>
              )}
            </PhotoEditing>
          </PlanScrollView>
        ) : null}
      </View>
    </KeyboardAvoidingView>
  );
}
