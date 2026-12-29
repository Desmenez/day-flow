import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { PicturesSwitch } from '@/features/photos/pictures-switch';
import { useAiClipboard } from '@/hooks/use-ai-clipboard';
import { useI18n } from '@/i18n/use-i18n';

type AiAssistantPanelProps = { prompt: string; onPaste: (text: string) => void };

export function AiAssistantPanel({ prompt, onPaste }: AiAssistantPanelProps) {
  const { t } = useI18n();
  const { isCopied, copy, paste } = useAiClipboard(prompt, onPaste);

  return (
    <View className="gap-3 rounded-card border border-line bg-surface p-4">
      <View>
        <Text variant="strong">{t('editor.ai.title')}</Text>
        <Text variant="detail">{t('editor.ai.body')}</Text>
      </View>
      <PicturesSwitch />
      <Button
        label={t(isCopied ? 'editor.ai.copied' : 'editor.ai.copy')}
        icon={isCopied ? 'checkmark' : 'copy-outline'}
        variant="secondary"
        onPress={copy}
      />
      <Button
        label={t('editor.ai.paste')}
        icon="clipboard-outline"
        variant="secondary"
        onPress={paste}
      />
    </View>
  );
}
