import { use } from 'react';
import { Text as NativeText, type TextProps as NativeTextProps } from 'react-native';

import { TextSizeContext } from './text-size';

const VARIANTS = {
  display: 'text-display font-bold',
  heading: 'text-heading font-semibold',
  title: 'text-title font-semibold',
  body: 'text-body',
  strong: 'text-body font-semibold',
  label: 'text-label font-medium',
  detail: 'text-label',
  caption: 'text-caption',
  code: 'text-label font-mono',
} as const;

const TONES = {
  ink: 'text-ink',
  muted: 'text-ink-muted',
  accent: 'text-accent',
  'on-accent': 'text-on-accent',
  danger: 'text-danger',
  notice: 'text-notice',
  'on-next': 'text-on-next',
  'on-next-button': 'text-on-next-button',
  'on-category': 'text-on-category',
  'on-shade': 'text-on-shade',
  'on-shade-accent': 'text-on-shade-accent',
} as const;

const MUTED_BY_DEFAULT: ReadonlySet<keyof typeof VARIANTS> = new Set([
  'label',
  'detail',
  'caption',
]);

type TextProps = NativeTextProps & {
  variant?: keyof typeof VARIANTS;
  tone?: keyof typeof TONES;
};

/**
 * Set size, weight and colour with `variant` and `tone`, not `className`. When two
 * classes set the same property, their order in the stylesheet decides which wins.
 */
export function Text({ variant = 'body', tone, className = '', ...props }: TextProps) {
  const color = TONES[tone ?? (MUTED_BY_DEFAULT.has(variant) ? 'muted' : 'ink')];
  // A new text for a new size: otherwise it keeps the space of the old size and is cut off.
  const size = use(TextSizeContext);
  return (
    <NativeText key={size} className={`${VARIANTS[variant]} ${color} ${className}`} {...props} />
  );
}
