import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';

import { TextField } from '@/components/ui/text-field';
import { useI18n } from '@/i18n/use-i18n';

import { CategoryPicker } from './category-picker';
import type { DraftErrors, TemplateDraft } from './template-draft';

type TemplateDetailsFormProps = {
  draft: TemplateDraft;
  errors: DraftErrors;
  onChange: (changes: Partial<TemplateDraft>) => void;
  /** Shown above the fields. */
  children: ReactNode;
};

export function TemplateDetailsForm({
  draft,
  errors,
  onChange,
  children,
}: TemplateDetailsFormProps) {
  const { t } = useI18n();

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerClassName="gap-5 px-gutter py-5"
    >
      {children}
      <TextField
        label={t('editor.field.title')}
        value={draft.title}
        onChangeText={(title) => onChange({ title })}
        error={errors.title && t('editor.error.title')}
      />
      <CategoryPicker
        value={draft.categoryId}
        onChange={(categoryId) => onChange({ categoryId })}
      />
      <TextField
        label={t('editor.field.duration')}
        value={draft.duration}
        onChangeText={(duration) => onChange({ duration })}
        keyboardType="number-pad"
        error={errors.duration && t('editor.error.duration')}
      />
      <TextField
        label={t('editor.field.tags')}
        value={draft.tags}
        onChangeText={(tags) => onChange({ tags })}
        autoCapitalize="none"
      />
      <TextField
        label={t('editor.field.description')}
        value={draft.description}
        onChangeText={(description) => onChange({ description })}
        multiline
      />
    </ScrollView>
  );
}
