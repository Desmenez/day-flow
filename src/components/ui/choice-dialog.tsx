import { Modal, Pressable, ScrollView, View } from 'react-native';

import { useI18n } from '@/i18n/use-i18n';

import { Button } from './button';
import { Text } from './text';

type Choice = { label: string; detail?: string; onPress: () => void };

type ChoiceDialogProps = {
  title: string;
  body: string;
  choices: Choice[];
  /** The choices delete something. */
  isDestructive?: boolean;
  onClose: () => void;
};

/** A question with more answers than Android's own dialog has room for. Open while on screen. */
export function ChoiceDialog({ title, body, choices, isDestructive, onClose }: ChoiceDialogProps) {
  const { t } = useI18n();
  return (
    <Modal transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View className="flex-1 justify-center px-gutter">
        <Pressable
          onPress={onClose}
          // Cancel does the same for screen readers.
          accessible={false}
          importantForAccessibility="no"
          className="absolute inset-0 bg-scrim opacity-60"
        />
        <View
          accessibilityViewIsModal
          className="max-h-full shrink rounded-card border border-line bg-canvas"
        >
          <ScrollView contentContainerClassName="gap-3 p-5">
            <Text variant="title" accessibilityRole="header">
              {title}
            </Text>
            <Text tone="muted">{body}</Text>
            {choices.map(({ label, detail, onPress }) => (
              <Pressable
                key={label}
                accessibilityRole="button"
                accessibilityLabel={detail ? `${label}. ${detail}` : label}
                onPress={() => {
                  onClose();
                  onPress();
                }}
                className="min-h-touch justify-center rounded-card border border-line bg-surface px-4 py-3 active:opacity-60"
              >
                <Text variant="strong" tone={isDestructive ? 'danger' : 'ink'}>
                  {label}
                </Text>
                {detail ? <Text variant="detail">{detail}</Text> : null}
              </Pressable>
            ))}
            <Button label={t('common.cancel')} variant="secondary" onPress={onClose} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
