import { Text as NativeText, type TextProps as NativeTextProps } from 'react-native';

const VARIANTS = {
  display: 'text-display font-bold text-ink',
  title: 'text-title font-semibold text-ink',
  body: 'text-body text-ink',
  label: 'text-label font-medium text-ink-muted',
  caption: 'text-caption text-ink-muted',
} as const;

type TextProps = NativeTextProps & { variant?: keyof typeof VARIANTS };

export function Text({ variant = 'body', className = '', ...props }: TextProps) {
  return <NativeText className={`${VARIANTS[variant]} ${className}`} {...props} />;
}
