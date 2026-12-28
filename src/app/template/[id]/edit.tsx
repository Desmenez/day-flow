import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { TemplateEditor } from '@/features/templates/template-editor';
import { templateRepository } from '@/features/templates/template-store';
import { useI18n } from '@/i18n/use-i18n';

export default function EditTemplateScreen() {
  const { t } = useI18n();
  const { id } = useLocalSearchParams<{ id: string }>();
  // Read once: the editor keeps its own copy until the user saves.
  const [template] = useState(() => templateRepository.get(id));

  if (template) return <TemplateEditor template={template} />;
  return (
    <View className="flex-1 bg-canvas">
      <EmptyState
        icon="help-circle-outline"
        title={t('template.missing.title')}
        body={t('template.missing.body')}
      />
    </View>
  );
}
