# Roadmap

| Milestone | Scope                                                                         | Status                                   |
| --------- | ----------------------------------------------------------------------------- | ---------------------------------------- |
| M0        | Project foundation                                                            | Done                                     |
| M1        | Activity Library: template CRUD, editor, Markdown preview, samples, AI prompt | Done                                     |
| M2        | Activity execution: checklists, occurrences, completion and skip              | Implemented, awaiting the owner's review |
| M3        | Today and scheduling                                                          | Next                                     |
| After M3  | Simple one-time reminders, the last part of the MVP                           |                                          |
| M4        | Calendar: day, week, month, conflicts, rescheduling                           |                                          |
| M5        | Repeating reminders and recurrence                                            |                                          |
| M6        | Markdown import and export, ZIP, Share Sheet                                  |                                          |
| M7        | Routines and history                                                          |                                          |
| M8        | Backup and optional sync                                                      |                                          |
| M9        | AI features                                                                   |                                          |

## M2 report (2026-12-28)

### Implemented

- Start an activity from a template. It gets its own copy of the content and its own ticks
- Tappable checkboxes, with progress
- Complete, Skip and Reopen. Finished activities are locked
- "In progress" at the top of Library; Continue, Start again and the latest finished activity on the template
- "Update from template", with a warning if ticks would be lost
- Delete an activity, after confirming
- "Complete automatically" in Settings, off by default

New code is in `src/features/activities`, `src/app/activity`, `src/db/schema/activities.ts`, `src/db/repositories/activity-repository.ts`, and `list-tasks.ts`, `task-item.tsx` and `task-state.ts` in `src/features/markdown`. Decisions 15–20 are in [DECISIONS.md](DECISIONS.md).

### How to test

1. Open a template and tap Start. Tick some steps.
2. Close the app fully, reopen it, and continue from Library.
3. Tap Complete, then Reopen. Try Skip too.
4. Edit the template, then open the activity and tap "Update from template".
5. In Settings, turn on "Complete automatically" and tick every step.

### Acceptance criteria

| Criterion                                                            | Result                                                     |
| -------------------------------------------------------------------- | ---------------------------------------------------------- |
| Ticks survive closing the app                                        | Passed on the phone                                        |
| Two activities from one template have separate ticks                 | Passed on the phone                                        |
| Complete, Skip and Reopen keep the ticks                             | Passed on the phone                                        |
| Editing or deleting a template doesn't change its activities         | Passed on the phone                                        |
| Update from template keeps ticks by the agreed rules and warns first | Passed on the phone and in tests                           |
| Ticking feels instant with a 10 KB document                          | Passed: about 45 ms in production mode with 176 checkboxes |
| An M1 database upgrades with nothing lost                            | Passed in tests; the phone's M1 templates were kept        |
| Thai and English, light and dark                                     | Passed on the phone, including text at 150%                |

### Problems found on the phone and fixed

- A tick redrew every checkbox, taking about 490 ms in development mode with 176 of them. Now only the changed one is redrawn (about 155 ms in development mode).
- Starting an activity read the same text three times. The last document is now remembered.
- Completing pushed the text down. The result is now shown in the bottom bar.

### Known limitations

- Finished activities can only be reached from their template, and only the latest one. If the template is deleted, they stay saved but can't be opened until M7 adds history.
- Rewording a step loses its tick when updating from the template.
- The content of a single activity can't be edited.
- TalkBack wasn't tested. A link inside a step may not be reachable with it.
- Measured in Expo Go, not in a release build.

### Next

M3, Today and scheduling, after approval.

## M1 report (2026-12-28)

### Implemented

- Library with search, category filter, favourites and an "Add examples" button
- Create, edit, duplicate, favourite and delete templates, with warnings before deleting or losing changes
- Markdown preview for every element in the specification
- "Copy AI prompt" and "Paste answer": the prompt adapts to the category and app language, and pasting removes a surrounding code block and fills in empty fields
- Four sample templates in English and Thai

New code is in `src/features/templates`, `src/features/markdown`, `src/app/template`, `src/db/schema/templates.ts` and `src/db/repositories/template-repository.ts`. Decisions 10–14 are in [DECISIONS.md](DECISIONS.md).

### How to test

1. Open Library and tap "Add examples". Open one, then try Favourite, Duplicate and Delete.
2. Tap +, then "Copy AI prompt". Paste it into any AI, copy the answer, and tap "Paste answer".
3. Check the details and the Preview tab, then save.
4. Edit a template and press Back without saving.
5. Search and filter, then restart the app and check everything is still there.

### Acceptance criteria

| Criterion                                                         | Result                                                                    |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Create, edit, duplicate, favourite and delete; survives a restart | Passed on the phone                                                       |
| Sample recipe displays correctly in light and dark                | Passed on the phone                                                       |
| Search and filters work in English and Thai                       | Passed. Thai search text was tested automatically, not typed on the phone |
| Saved Markdown is identical to what was entered                   | Passed in tests                                                           |
| An M0 database upgrades without losing the theme                  | Passed in tests; the phone's M0 database also upgraded                    |

### Known limitations

- Relative images show a placeholder until M6. Web images need a connection the first time.
- Unsaved edits are lost if Android closes the app.
- A 10 KB document takes about 260 ms to parse in development mode on the test phone. Not measured in a release build.
- The AI prompt hasn't been tried with real answers from each assistant.
- Cover photos are planned for M6, with image import.

### Next

M2, Activity Execution, after approval. Decide first what happens to scheduled activities when their template is edited.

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
