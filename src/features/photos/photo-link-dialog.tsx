import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, ScrollView, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import { readPhotoLink, type LinkProblem } from './photo-link';

type PhotoLinkDialogProps = {
  /** A link the user copied before opening this. */
  initialLink: string;
  /** Downloads and adds the picture. The dialog stays open if there is a problem. */
  onAdd: (link: string, signal: AbortSignal) => Promise<LinkProblem | undefined>;
  onClose: () => void;
};

/** Asks for the web address of a picture. Open while on screen. */
export function PhotoLinkDialog({ initialLink, onAdd, onClose }: PhotoLinkDialogProps) {
  const { t } = useI18n();
  const colors = useThemeColors();
  const [text, setText] = useState(initialLink);
  const [problem, setProblem] = useState<LinkProblem | 'noLink'>();
  const [isBusy, setIsBusy] = useState(false);
  const download = useRef<AbortController>(undefined);
  useEffect(() => () => download.current?.abort(), []);

  const add = async () => {
    const link = readPhotoLink(text);
    if (!link) {
      setProblem('noLink');
      return;
    }
    const current = new AbortController();
    download.current = current;
    setProblem(undefined);
    setIsBusy(true);
    const found = await onAdd(link, current.signal);
    // The user went back, so this dialog is gone.
    if (current.signal.aborted) return;
    setIsBusy(false);
    if (found) setProblem(found);
    else onClose();
  };

  return (
    <Modal transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" className="flex-1 justify-center px-gutter">
        <View
          accessible={false}
          importantForAccessibility="no"
          className="absolute inset-0 bg-scrim opacity-60"
        />
        <View
          accessibilityViewIsModal
          className="max-h-full shrink rounded-card border border-line bg-canvas"
        >
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-3 p-5">
            <Text variant="title" accessibilityRole="header">
              {t('photo.link')}
            </Text>
            <Text tone="muted">{t('photo.link.body')}</Text>
            <TextField
              label={t('photo.link.label')}
              value={text}
              onChangeText={(value) => {
                setText(value);
                setProblem(undefined);
              }}
              error={problem ? t(`photo.link.${problem}`) : undefined}
              placeholder="https://"
              keyboardType="url"
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus={!initialLink}
              selectTextOnFocus
              editable={!isBusy}
              onSubmitEditing={() => void add()}
            />
            {isBusy ? (
              <View className="min-h-touch items-center justify-center">
                <ActivityIndicator
                  size="large"
                  color={colors.accent}
                  accessibilityLabel={t('photo.link.busy')}
                />
              </View>
            ) : (
              <Button label={t('photo.link.add')} onPress={() => void add()} />
            )}
            <Button label={t('common.cancel')} variant="secondary" onPress={onClose} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
