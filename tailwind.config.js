const plugin = require('tailwindcss/plugin');
const palette = require('./src/theme/palette.json');

/** '#17695A' -> '23 105 90', the form Tailwind needs for opacity modifiers. */
const toChannels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ');

const toCssVariables = (colors) =>
  Object.fromEntries(Object.entries(colors).map(([name, hex]) => [`--${name}`, toChannels(hex)]));

const colorNames = Object.keys(palette.light);

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    // Replaces Tailwind's palette so only design tokens can be used.
    colors: {
      transparent: 'transparent',
      ...Object.fromEntries(
        colorNames.map((name) => [name, `rgb(var(--${name}) / <alpha-value>)`]),
      ),
    },
    // Line heights leave room for Thai vowels and tone marks above and below the line.
    fontSize: {
      display: ['34px', { lineHeight: '50px' }],
      heading: ['26px', { lineHeight: '40px' }],
      title: ['20px', { lineHeight: '32px' }],
      body: ['16px', { lineHeight: '26px' }],
      label: ['14px', { lineHeight: '22px' }],
      caption: ['12px', { lineHeight: '20px' }],
    },
    extend: {
      spacing: { gutter: '20px', touch: '48px' },
      borderRadius: { tile: '16px', card: '24px' },
      fontFamily: { mono: ['monospace'] },
    },
  },
  plugins: [
    plugin(({ addBase }) => {
      addBase({
        ':root': toCssVariables(palette.light),
        '.dark:root': toCssVariables(palette.dark),
      });
    }),
  ],
};
