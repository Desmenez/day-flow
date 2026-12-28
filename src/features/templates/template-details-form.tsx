import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { useI18n } from '@/i18n/use-i18n';

import { CategoryIcon } from './category-icon';
import type { DraftErrors, TemplateDraft } from './template-draft';
import type { LabelledCategory } from './use-categories';

type TemplateDetailsFormProps = {
  draft: TemplateDraft;
  errors: DraftErrors;
  categories: LabelledCategory[];
  onChange: (changes: Partial<TemplateDraft>) => void;
  /** Shown above the fields. */
  children: ReactNode;
};

export function TemplateDetailsForm({
  draft,
  errors,
  categories,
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
      <View>
        <Text variant="label" className="mb-2">
          {t('editor.field.category')}
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {categories.map(({ id, label, icon, color }) => (
            <Chip
              key={id}
              label={label}
              selected={id === draft.categoryId}
              onPress={() => onChange({ categoryId: id })}
              icon={<CategoryIcon icon={icon} color={color} size={16} />}
            />
          ))}
        </View>
      </View>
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
