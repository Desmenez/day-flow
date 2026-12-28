import palette from './palette.json';

export type ColorScheme = 'light' | 'dark';
export type ColorName = keyof typeof palette.light;

/**
 * Raw token values, for APIs that need a colour rather than a class name
 * (tab bar, icons, system UI). Everything else should use NativeWind classes.
 */
export const colors: Record<ColorScheme, Record<ColorName, string>> = palette;
