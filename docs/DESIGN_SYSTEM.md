# Design system

Called Flow Glow (decision 86). The day is a line, the next activity is a bright card on it, and a soft light is behind the top of the screen. Colour is reserved for categories and actions.

## Colour

Defined once in `src/theme/palette.json` for light and dark. Tailwind turns each token into a class (`bg-canvas`, `text-ink-muted`). `useThemeColors()` gives raw values for props that can't take a class. Tailwind's default palette is removed, so only tokens work.

| Token                     | Use                                             |
| ------------------------- | ----------------------------------------------- |
| `canvas`, `surface`       | Screen background; grouped content on top of it |
| `ink`, `ink-muted`        | Primary and secondary text                      |
| `line`                    | Borders and dividers                            |
| `accent`, `on-accent`     | Primary actions and selection; text on accent   |
| `danger`                  | Errors and destructive actions                  |
| `notice`                  | Activities at the same time: worth knowing      |
| `protein`, `carbs`, `fat` | The parts of the energy on a nutrition card     |
| `scrim`                   | Darkens the screen behind a dialog; shadows     |
| `selected`                | The chosen tab or option; secondary buttons     |
| `glow`                    | The soft light behind the top of a screen       |
| `next*`, `on-next*`       | The card of the next activity and its button    |
| `shade*`, `on-shade*`     | On photos: the same in light and dark           |
| `on-category`             | Icons and words on a category's colour          |
| `category-*`              | One for each of the twelve default categories   |

A test checks that every text colour meets WCAG AA contrast (4.5:1) on both backgrounds in both themes.

## Type

System font, so Thai uses the device's own Thai typeface. Use the `Text` component. `variant` sets size and weight: `display` 34/50, `heading` 26/40, `title` 20/32, `body` and `strong` 16/26, `label`, `detail` and `code` 14/22, `caption` 12/20. `tone` sets the colour. Don't set these with classes, because competing classes are resolved by stylesheet order. Line heights are generous so Thai vowels and tone marks aren't clipped.

## Layout

- Screen margin: `px-gutter` (20)
- Minimum touch target: `min-h-touch` (48)
- Grouped content: `rounded-card` (24) on `surface`, without a border
- Pictures in a card: `rounded-tile` (16)
- Shadows only below what floats: the tab bar, the + button and the card of the next activity
- Gradients are drawn by React Native itself, with `gradient` and `stop` from `src/components/ui/gradients.tsx`. Its property still has the name `experimental_backgroundImage`, so check them after an update of React Native.
- The tab bar floats above the content. Every tab leaves `useBarSpace` free at its end, and has `BarFade` before its + button.

## Movement

Every movement tells something: what was chosen, what is going on, or what has just happened. The parts are in `src/components/ui/motion.tsx`, made with Reanimated.

- `SlidingPill` moves to the chosen tab or option, and `Pop` gives a small bounce to a new tab's icon and to a new tick
- `Appear` lets the rows of Today rise into place one after another, and `Glide` moves what is below something that opens
- `Pulse` is a growing ring for what is going on right now: a started activity, or one whose time has come. Nothing else moves without end, and it rests while another screen is open.
- `ProgressFill` slides to its new length
- `CalendarPager` moves the pages of the calendar with the finger
- `EventChip` fills its star and lets sparks fly from it
- `ActivityMoment` shows "Started!" or "Well done!" over the screen, without blocking it
- Changes take 0.13 to 0.45 seconds. Everything stays still if the phone is set to remove animations, so check `useReducedMotion` in new ones.
- Use `style` on `Animated.View`, because it doesn't know class names

## Components

`Screen`, `TabBar`, `BottomBar`, `Text`, `Button`, `Chip`, `TextField`, `SegmentedControl`, `SwitchRow`, `MoreButton`, `EmptyState`, `FloatingButton`, `HeaderButton`, `DateTimeDialog`, `ChoiceDialog`, `OptionRow`, `Stepper`, `Wheel` and `Sheet`, in `src/components/ui`. `OptionRow` is one of a list where only one can be chosen, `Stepper` a value between − and +, and `Wheel` a number to roll to. A `Sheet` slides in from below with the fields of one thing, and what changes in it counts right away. It starts to move only once its window is there (`onShow`), and moves on the native side, so keep heavy work out of its opening.

Plans have `TaskCard`, `NutritionCard` and `FactsRow`, in `src/features/markdown`. A step or ingredient has a tile with the user's photo, or else its emoji. While editing, the tile is a button with a small camera.

Lists of activities have `ActivityRow`, with a `CategoryBadge`: a circle of 52, and only an outline for what was missed or skipped. Its other categories are `OtherCategories`, circles of 28 at the end of the row: three, or two and a number. `Timeline` draws the line behind them. `NextActivity` is the card on Today, with the cover photo if there is one, and those at the same time in a darker part below. `SameTimeBox` puts activities at the same time on one `surface`, with their badges joined. A row that passes midnight has a tail in its category's colour towards the other day, and a label with a moon or an arrow.

Today has its own page, `DayPage` in `src/features/today`. Its title becomes one line when the content scrolls, and stays at the top with `WeekStrip`. The date is always visible.

Calendar has `PlanBlock` in Day, smaller blocks in Week, and `LongBar` for a trip, which Today has too. `useItemLook` gives all of them their colours: filled when still to do, pale when completed (26% of the colour, and 16% in light), and an outline when overdue, missed or skipped. Words on a pale colour are `ink-muted` in light, where the colour itself is too hard to read. `PhotoFill` puts a cover behind words with enough shade, and an edge in the category's colour. A block that goes on in another day has a flat edge there.

The plan editor, in `src/features/editor`, shows each part as on its page. The selected one has an `accent` outline, and its buttons are at the bottom, one line while the keyboard is open. Two lines at the right edge (`Grip`) are for pulling a part, and a tap on them selects it. While something is moved, every part is a line of 60. A photo has a round handle at its corner. Whatever is done by pulling can also be done with buttons.

`PlanPage`, in `src/features/templates`, is the page of an activity and of a template. Its cover goes up to the edge of the phone and disappears into the background. While editing, `CoverField` shows it as a card, cut to 4:3 if it is tall.

The summary, in `src/features/summary`, has `TimeRing`: a ring of 272 with round parts in the colours of the categories, each with its icon. The others are pale while one is chosen. `DayBars` has a bar for each day, with every number in a week and only the highest in a month. `CaloriesCard` is the bright card of Today, with dark bars. The ring and its number (`useCountUp`) and the bars all take `GRAPH_DURATION`, so that a graph and its number arrive together. `PageTitle` is for a page with `Glow` that isn't a tab: a round back button beside the title.

## App icon

A white D with a checkmark on the light accent green. `assets/icon.svg` is the source, and the PNG files in `assets/images` are drawn from it: the app icon, the opening screen (light and dark), Android's themed icon and the reminder icon. The last two use only their shape, so the checkmark must stay cut out. Keep the mark inside the middle 66 of 108 units, because phones cut icons into different shapes.
