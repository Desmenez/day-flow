import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useI18n } from '@/i18n/use-i18n';

type AiAssistantPanelProps = { prompt: string; onPaste: (text: string) => void };

export function AiAssistantPanel({ prompt, onPaste }: AiAssistantPanelProps) {
  const { t } = useI18n();
  const [copiedPrompt, setCopiedPrompt] = useState<string>();

  const copy = async () => {
    try {
      await Clipboard.setStringAsync(prompt);
      setCopiedPrompt(prompt);
    } catch (error) {
      console.warn('Copying failed', error);
      Alert.alert(t('editor.paste.failed'));
    }
  };

  const paste = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (!text.trim()) Alert.alert(t('editor.paste.empty'));
      // An easy slip: the prompt is still the last thing copied.
      else if (text.trim() === prompt.trim()) Alert.alert(t('editor.paste.isPrompt'));
      else onPaste(text);
    } catch (error) {
      console.warn('Pasting failed', error);
      Alert.alert(t('editor.paste.failed'));
    }
  };

  const isCopied = copiedPrompt === prompt;
  return (
    <View className="gap-3 rounded-card border border-line bg-surface p-4">
      <View>
        <Text variant="strong">{t('editor.ai.title')}</Text>
        <Text variant="detail">{t('editor.ai.body')}</Text>
      </View>
      <Button
        label={t(isCopied ? 'editor.ai.copied' : 'editor.ai.copy')}
        icon={isCopied ? 'checkmark' : 'copy-outline'}
        variant="secondary"
        onPress={() => void copy()}
      />
      <Button
        label={t('editor.ai.paste')}
        icon="clipboard-outline"
        variant="secondary"
        onPress={() => void paste()}
      />
    </View>
  );
}
