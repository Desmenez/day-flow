import { ScrollView, type ScrollViewProps } from 'react-native';

/**
 * Scrolls a text shown by `MarkdownView`. Android would otherwise move a mini app into view at its
 * first touch, so the plan would jump away under the finger.
 */
export function PlanScrollView(props: ScrollViewProps) {
  return <ScrollView scrollsChildToFocus={false} {...props} />;
}
