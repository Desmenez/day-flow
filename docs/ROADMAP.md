# Roadmap

| Milestone | Scope                                                              | Status                                   |
| --------- | ------------------------------------------------------------------ | ---------------------------------------- |
| M0        | Project foundation                                                 | Implemented, awaiting the owner's review |
| M1        | Activity Library: template CRUD, editor, Markdown preview, samples | Next                                     |
| M2        | Activity execution: checklists, occurrences, completion and skip   |                                          |
| M3        | Today and scheduling                                               |                                          |
| M4        | Calendar: day, week, month, conflicts, rescheduling                |                                          |
| M5        | Reminders and recurrence                                           |                                          |
| M6        | Markdown import and export, ZIP, Share Sheet                       |                                          |
| M7        | Routines and history                                               |                                          |
| M8        | Backup and optional sync                                           |                                          |
| M9        | AI features                                                        |                                          |

Open question: bring simple one-time reminders forward into the MVP. See [PRODUCT.md](PRODUCT.md).

## M0 report (2026-12-28)

### Implemented

- Expo SDK 57 project with strict TypeScript, ESLint, Prettier and Jest
- NativeWind with light and dark design tokens, including category colours
- SQLite and Drizzle with a first migration, a startup error screen with retry, and a transaction helper
- Today, Calendar, Library and Settings tabs with empty states
- A System/Light/Dark setting saved in SQLite
- English and Thai text, following the device language
- `CLAUDE.md` and these docs

All files are new. Decisions are in [DECISIONS.md](DECISIONS.md).

### How to test

1. Run `pnpm android` with the phone connected.
2. Open each tab.
3. In Settings, choose Light or Dark. Close the app fully and reopen it.
4. Switch the phone's language to Thai and check the labels.

### Acceptance criteria

| Criterion                                              | Result                                          |
| ------------------------------------------------------ | ----------------------------------------------- |
| Type checking, linting, tests and `expo-doctor` pass   | Passed                                          |
| Opens on a physical Android phone and all tabs work    | Passed (vivo I2220, Android 16, Expo Go 57.0.9) |
| Theme survives a restart                               | Passed                                          |
| Migrations work on a new database and aren't reapplied | Passed on the phone and in tests                |

### Problems found on the phone and fixed

- The first migration failed because `PRAGMA journal_mode` was left open. The test database now reproduces this behaviour.
- The time zone in Settings was cut off after switching theme.

### Known limitations

- The app icon and splash image are Expo's placeholders.
- Tested only in Expo Go, on one phone. No release build or iOS testing.
- The startup error's "Try again" button was not tapped during testing.

### Next

M1, the Activity Library, after approval.
