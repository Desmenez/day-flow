import { Stack, useRouter } from 'expo-router';
import { useHeaderHeight, useNavigation, usePreventRemove } from 'expo-router/react-navigation';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SegmentedControl } from '@/components/ui/segmented-control';
import { Text } from '@/components/ui/text';
import type { Template } from '@/db/repositories/template-repository';
import { MarkdownInput } from '@/features/markdown/markdown-input';
import { MarkdownView } from '@/features/markdown/markdown-view';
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

/** Creates a template, or edits the one given. */
export function TemplateEditor({ template }: { template?: Template }) {
  const { t, language } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const isKeyboardVisible = useKeyboardVisible();
  const { categories } = useCategories();

  const [initialDraft] = useState(() => (template ? toDraft(template) : EMPTY_DRAFT));
  const [draft, setDraft] = useState(initialDraft);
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
        setSavedId(templateRepository.create([result.input])[0]);
      }
    });
  };

  const paste = (text: string) => {
    const replace = () => {
      const result = applyPaste(draft, text, (name) => findCategoryId(categories, name));
      setDraft(result.draft);
      setErrors({});
      setPasteNotice(result.frontMatterIsInvalid ? 'invalid' : 'done');
    };
    if (!draft.markdown.trim()) return replace();
    Alert.alert(t('editor.replace.title'), t('editor.replace.body'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('editor.replace.confirm'), style: 'destructive', onPress: replace },
    ]);
  };

  const categoryIds = categories.map((category) => category.id);
  const prompt = buildAiPrompt({ language, categoryId: draft.categoryId, categoryIds });

  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
      className="flex-1 bg-canvas"
    >
      <Stack.Screen
        options={{
          title: t(template ? 'editor.title.edit' : 'editor.title.new'),
          headerRight: () => <SaveButton label={t('editor.save')} onPress={save} />,
        }}
      />
      <SegmentedControl
        value={mode}
        onChange={setMode}
        options={[
          { value: 'details', label: t('editor.mode.details') },
          { value: 'write', label: t('editor.mode.write') },
          { value: 'preview', label: t('editor.mode.preview') },
        ]}
      />
      <View className="flex-1" style={{ paddingBottom: isKeyboardVisible ? 0 : insets.bottom }}>
        {mode === 'details' ? (
          <TemplateDetailsForm
            draft={draft}
            errors={errors}
            categories={categories}
            onChange={(changes) => {
              setDraft((current) => ({ ...current, ...changes }));
              setErrors({});
            }}
          >
            <AiAssistantPanel prompt={prompt} onPaste={paste} />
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
          <ScrollView contentContainerClassName="px-gutter py-5">
            {draft.markdown.trim() ? (
              <MarkdownView source={draft.markdown} />
            ) : (
              <Text tone="muted">{t('editor.preview.empty')}</Text>
            )}
          </ScrollView>
        ) : null}
      </View>
    </KeyboardAvoidingView>
  );
}

/**
 * Asks before unsaved changes are lost. The guard stays on after saving and lets the screen close:
 * turning it off at that moment updates the header of a closed screen, which crashes Android.
 */
function useConfirmDiscard(hasChanges: boolean, isSaved: boolean) {
  const { t } = useI18n();
  const navigation = useNavigation();

  usePreventRemove(hasChanges, ({ data }) => {
    if (isSaved) {
      navigation.dispatch(data.action);
      return;
    }
    Alert.alert(t('editor.discard.title'), t('editor.discard.body'), [
      { text: t('editor.discard.keep'), style: 'cancel' },
      {
        text: t('editor.discard.confirm'),
        style: 'destructive',
        onPress: () => navigation.dispatch(data.action),
      },
    ]);
  });
}

function SaveButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-touch min-w-[48px] items-center justify-center px-2 active:opacity-60"
    >
      <Text variant="strong" tone="accent">
        {label}
      </Text>
    </Pressable>
  );
}
