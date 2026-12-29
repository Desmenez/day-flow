# Design system

Calm and minimal: neutral surfaces, one accent, and colour reserved for categories and actions.

## Colour

Defined once in `src/theme/palette.json` for light and dark. Tailwind turns each token into a class (`bg-canvas`, `text-ink-muted`). `useThemeColors()` gives raw values for props that can't take a class. Tailwind's default palette is removed, so only tokens work.

| Token                     | Use                                             |
| ------------------------- | ----------------------------------------------- |
| `canvas`, `surface`       | Screen background; grouped content on top of it |
| `ink`, `ink-muted`        | Primary and secondary text                      |
| `line`                    | Borders and dividers                            |
| `accent`, `on-accent`     | Primary actions and selection; text on accent   |
| `danger`                  | Errors and destructive actions                  |
| `protein`, `carbs`, `fat` | The parts of the energy on a nutrition card     |
| `scrim`                   | Darkens the screen behind a dialog              |
| `category-*`              | One for each of the ten default categories      |

A test checks that every text colour meets WCAG AA contrast (4.5:1) on both backgrounds in both themes.

## Type

System font, so Thai uses the device's own Thai typeface. Use the `Text` component. `variant` sets size and weight: `display` 30/44, `heading` 24/36, `title` 20/32, `body` and `strong` 16/26, `label`, `detail` and `code` 14/22, `caption` 12/20. `tone` sets the colour. Don't set these with classes, because competing classes are resolved by stylesheet order. Line heights are generous so Thai vowels and tone marks aren't clipped.

## Layout

- Screen margin: `px-gutter` (20)
- Minimum touch target: `min-h-touch` (48)
- Grouped content: `rounded-card` (16) with a `border-line` border, no shadows

## Components

`Screen`, `Text`, `Button`, `Chip`, `TextField`, `SegmentedControl`, `SwitchRow`, `MoreButton`, `EmptyState`, `FloatingButton`, `HeaderButton`, `DateTimeDialog` and `ChoiceDialog`, in `src/components/ui`.

Plans have `TaskCard`, `NutritionCard` and `FactsRow`, in `src/features/markdown`. A step or ingredient has a tile with the user's photo, or else its emoji. While editing, the tile is a button with a small camera. `Cover`, in `src/features/photos`, is the large photo above the title. Tall photos are cut to 4:3, so the plan stays on the screen.

## App icon

A white D with a checkmark on the light accent green. `assets/icon.svg` is the source, and the PNG files in `assets/images` are drawn from it: the app icon, the opening screen (light and dark), Android's themed icon and the reminder icon. The last two use only their shape, so the checkmark must stay cut out. Keep the mark inside the middle 66 of 108 units, because phones cut icons into different shapes.
