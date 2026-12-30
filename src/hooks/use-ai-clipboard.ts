import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Alert } from 'react-native';

import { useI18n } from '@/i18n/use-i18n';

/** About as much as a file may have. */
const MAX_LENGTH = 1024 * 1024;

/** Copies a prompt for an AI assistant, and takes its answer from the clipboard. */
export function useAiClipboard(
  prompt: string,
  onPaste: (text: string) => void,
  onCopied?: () => void,
) {
  const { t } = useI18n();
  const [copiedPrompt, setCopiedPrompt] = useState<string>();

  const copy = async () => {
    try {
      await Clipboard.setStringAsync(prompt);
      setCopiedPrompt(prompt);
      onCopied?.();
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
      else if (text.length > MAX_LENGTH) Alert.alert(t('editor.paste.tooBig'));
      else onPaste(text);
    } catch (error) {
      console.warn('Pasting failed', error);
      Alert.alert(t('editor.paste.failed'));
    }
  };

  return {
    isCopied: copiedPrompt === prompt,
    copy: () => void copy(),
    paste: () => void paste(),
  };
}
