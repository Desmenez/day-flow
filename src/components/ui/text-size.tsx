import { createContext, type PropsWithChildren } from 'react';
import { useWindowDimensions } from 'react-native';

/** The phone's text size setting: 1 is normal. */
export const TextSizeContext = createContext(1);

/** Tells every `Text` when the phone's text size changes, without a listener in each. */
export function TextSizeProvider({ children }: PropsWithChildren) {
  const { fontScale } = useWindowDimensions();
  return <TextSizeContext value={fontScale}>{children}</TextSizeContext>;
}
