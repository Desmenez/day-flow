import { colors, type ColorName, type ColorScheme } from './colors';

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light = 0, dark = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** Backgrounds, and text that is only used on one of them. */
const NOT_TEXT: ColorName[] = [
  'canvas',
  'surface',
  'line',
  'on-accent',
  'scrim',
  'glow',
  'selected',
  'next',
  'next-end',
  'on-next',
  'next-button',
  'on-next-button',
  'shade',
  'on-shade',
  'shade-accent',
  'on-shade-accent',
  'on-category',
];

/** Text or an icon, and what it is on. */
const PAIRS: [ColorName, ColorName][] = [
  ['on-accent', 'accent'],
  ['on-accent', 'notice'],
  ['notice', 'selected'],
  ['ink', 'selected'],
  ['accent', 'selected'],
  ['on-next', 'next'],
  ['on-next', 'next-end'],
  ['on-next-button', 'next-button'],
  ['on-shade', 'shade'],
  ['on-shade-accent', 'shade-accent'],
];

describe.each<ColorScheme>(['light', 'dark'])('%s theme', (scheme) => {
  const theme = colors[scheme];
  const textColors = (Object.keys(theme) as ColorName[]).filter((name) => !NOT_TEXT.includes(name));

  it.each(textColors)('%s is readable on every background (WCAG AA)', (name) => {
    expect(contrast(theme[name], theme.canvas)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(theme[name], theme.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(PAIRS)('%s is readable on %s', (text, background) => {
    expect(contrast(theme[text], theme[background])).toBeGreaterThanOrEqual(4.5);
  });

  it('icons are clear on every category colour', () => {
    const categories = (Object.keys(theme) as ColorName[]).filter((name) =>
      name.startsWith('category-'),
    );
    for (const name of categories) {
      expect(contrast(theme['on-category'], theme[name])).toBeGreaterThanOrEqual(4.5);
    }
  });
});
