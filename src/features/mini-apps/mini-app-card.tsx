import Ionicons from '@expo/vector-icons/Ionicons';
import { useColorScheme } from 'nativewind';
import { useFocusEffect } from 'expo-router';
import { useCallback, use, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Text } from '@/components/ui/text';
import type { MiniApp } from '@/features/markdown/mini-app';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import type { Entries } from './entries';
import { EntriesOwnerContext, findEntries, saveEntries } from './entry-store';
import {
  buildMiniAppPage,
  changeColorsScript,
  readMiniAppMessage,
  withoutScreenHeight,
} from './mini-app-page';

const FIRST_HEIGHT = 160;
/** A taller one scrolls within itself. */
const MAX_HEIGHT = 2400;

/** A mini app within a plan, as tall as its content. */
export function MiniAppCard({ title, code }: MiniApp) {
  const { t } = useI18n();
  const colors = useThemeColors();
  const [isOpen, setIsOpen] = useState(false);
  const [height, setHeight] = useState(FIRST_HEIGHT);
  const entries = useEntries(code);
  const name = title || t('miniApp.untitled');
  return (
    <View className="overflow-hidden rounded-card border border-line bg-surface">
      <View className="flex-row items-center gap-3 border-b border-line pl-4">
        <Ionicons name="apps-outline" size={20} color={colors.accent} accessible={false} />
        <Text variant="strong" className="flex-1 py-3">
          {name}
        </Text>
        <IconButton
          icon="expand-outline"
          label={t('miniApp.open', { title: name })}
          onPress={() => setIsOpen(true)}
        />
      </View>
      {entries.isUnsaved ? <Problem text={t('miniApp.unsaved')} /> : null}
      <MiniAppFrame
        key={entries.restarts}
        code={withoutScreenHeight(code)}
        readEntries={entries.read}
        // The one on the full screen has the newer entries.
        onEntries={isOpen ? undefined : entries.keepInPlan}
        height={height}
        onHeight={setHeight}
      />
      {isOpen ? (
        <FullScreen
          title={name}
          onClose={() => {
            setIsOpen(false);
            entries.restartIfChanged();
          }}
        >
          {entries.isUnsaved ? <Problem text={t('miniApp.unsaved')} /> : null}
          <MiniAppFrame code={code} readEntries={entries.read} onEntries={entries.keep} />
        </FullScreen>
      ) : null}
    </View>
  );
}

function Problem({ text }: { text: string }) {
  return (
    <Text variant="label" tone="danger" accessibilityLiveRegion="polite" className="px-4 pt-3">
      {text}
    </Text>
  );
}

/** What the user did in a mini app, shared by the one in the plan and the one on the full screen. */
function useEntries(code: string) {
  const owner = use(EntriesOwnerContext);
  const [inMemory] = useState(() => new Map<string, Entries>());
  const [isUnsaved, setIsUnsaved] = useState(false);
  const [restarts, setRestarts] = useState(0);
  /** The entries that the one in the plan has, as text to compare. */
  const shown = useRef<string>(undefined);

  const read = useCallback(
    () => (owner ? findEntries(owner, code) : inMemory.get(code)),
    [owner, code, inMemory],
  );
  const keep = (entries: Entries | undefined) => {
    if (entries && !owner) inMemory.set(code, entries);
    setIsUnsaved(!entries || (owner !== undefined && !saveEntries(owner, code, entries)));
  };
  const keepInPlan = (entries: Entries | undefined) => {
    if (entries) shown.current = JSON.stringify(entries);
    keep(entries);
  };
  const restartIfChanged = useCallback(() => {
    const newest = JSON.stringify(read() ?? null);
    const isChanged = shown.current !== undefined && newest !== shown.current;
    shown.current = newest;
    if (isChanged) setRestarts((count) => count + 1);
  }, [read]);
  // It can also have been used on another screen, such as the preview while editing.
  useFocusEffect(restartIfChanged);
  return { read, keep, keepInPlan, isUnsaved, restarts, restartIfChanged };
}

type FullScreenProps = { title: string; onClose: () => void; children: React.ReactNode };

function FullScreen({ title, onClose, children }: FullScreenProps) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  return (
    <Modal animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior="padding" className="flex-1 bg-surface">
        <View className="flex-1" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
          <View className="flex-row items-center border-b border-line pl-4">
            <Text variant="strong" accessibilityRole="header" className="flex-1 py-3">
              {title}
            </Text>
            <IconButton icon="close" label={t('miniApp.close')} onPress={onClose} />
          </View>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

type MiniAppFrameProps = {
  code: string;
  /** What it starts with. Read once. */
  readEntries: () => Entries | undefined;
  /** Not enough space gives nothing. */
  onEntries?: (entries: Entries | undefined) => void;
  /** Without it, it fills the screen. */
  height?: number;
  onHeight?: (height: number) => void;
};

/** Runs the code where it can't reach anything: see `mini-app-page.ts`. */
function MiniAppFrame({ code, readEntries, onEntries, height, onHeight }: MiniAppFrameProps) {
  const isFullScreen = height === undefined;
  const { t } = useI18n();
  const colors = useThemeColors();
  const isDark = useColorScheme().colorScheme === 'dark';
  const view = useRef<WebView>(null);
  // Made once for the same code: a new page would start the mini app again.
  const build = () => ({ code, html: buildMiniAppPage(code, colors, isDark, readEntries()) });
  const [page, setPage] = useState(build);
  const [isShown, setIsShown] = useState(false);
  const [hasProblem, setHasProblem] = useState(false);
  const [hasStopped, setHasStopped] = useState(false);
  if (page.code !== code) {
    setPage(build());
    setHasProblem(false);
  }

  useEffect(() => {
    view.current?.injectJavaScript(changeColorsScript(colors, isDark));
  }, [colors, isDark]);

  const read = ({ nativeEvent }: WebViewMessageEvent) => {
    const message = readMiniAppMessage(nativeEvent.data);
    if (!message) return;
    if ('problem' in message) setHasProblem(true);
    else if ('entries' in message) onEntries?.(message.entries);
    else if ('tooMuch' in message) onEntries?.(undefined);
    else onHeight?.(Math.min(message.height, MAX_HEIGHT));
  };

  if (hasStopped) {
    return (
      <View className="gap-3 p-4">
        <Text tone="muted">{t('miniApp.stopped')}</Text>
        <Button
          label={t('miniApp.again')}
          icon="refresh"
          variant="secondary"
          onPress={() => {
            setPage(build());
            setIsShown(false);
            setHasProblem(false);
            setHasStopped(false);
          }}
        />
      </View>
    );
  }
  return (
    <View className={isFullScreen ? 'flex-1' : ''}>
      {hasProblem ? <Problem text={t('miniApp.problem')} /> : null}
      <View style={isFullScreen ? styles.full : { height }}>
        <WebView
          ref={view}
          source={{ html: page.html, baseUrl: 'about:blank' }}
          // Every address is asked about here. Others would be opened in the browser.
          originWhitelist={['*']}
          onShouldStartLoadWithRequest={({ url }) => /^about:(blank|srcdoc)$/.test(url)}
          setSupportMultipleWindows={false}
          javaScriptCanOpenWindowsAutomatically={false}
          domStorageEnabled={false}
          allowFileAccess={false}
          cacheMode="LOAD_CACHE_ONLY"
          setBuiltInZoomControls={false}
          webviewDebuggingEnabled={false}
          overScrollMode="never"
          // Otherwise a swipe over it wouldn't scroll the plan.
          nestedScrollEnabled={isFullScreen || height === MAX_HEIGHT}
          onMessage={read}
          onLoadEnd={() => setIsShown(true)}
          onRenderProcessGone={() => setHasStopped(true)}
          onContentProcessDidTerminate={() => setHasStopped(true)}
          style={[styles.view, { opacity: isShown ? 1 : 0 }]}
        />
        {isShown ? null : (
          <View className="absolute inset-0 items-center justify-center">
            <ActivityIndicator color={colors.accent} />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  full: { flex: 1 },
  view: { flex: 1, backgroundColor: 'transparent' },
});
