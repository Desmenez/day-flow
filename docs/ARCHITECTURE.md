# Architecture

```
src/app        Routes. Thin: compose features, no business logic
src/features   UI, hooks and domain logic, grouped by feature
src/components Shared UI
src/db         Schema, migrations, repositories. The only code that runs queries
src/i18n       English and Thai strings
src/theme      Design tokens
src/hooks, src/utils, src/test
```

Dependencies point downwards: routes → features → repositories → SQLite. Folders for later milestones are created when they have something in them.

## Startup

1. The splash screen stays up.
2. `DatabaseProvider` runs any pending migrations. If that fails, it shows an error with a retry button.
3. `ThemePreferenceProvider` reads the saved theme synchronously, so the first screen is drawn in the right colours.
4. The splash screen hides and the tabs appear.

## Data

- SQLite is the source of truth.
- Migrations are bundled into the app and applied in one transaction, so a failure leaves the database as it was.
- Foreign keys are off during migrations and on afterwards (`src/db/migrate.ts`).
- `expo-sqlite`'s `withExclusiveTransactionAsync` opens a new connection without our foreign key setting. Don't use it.
- Repositories take a database as an argument, so tests can pass an in-memory one.

- `useDatabaseQuery` reads synchronously and reads again after any change to the database. Screens never keep their own copy of saved data. The template and activity editors are the exception: they hold a draft until the user saves.

## Markdown

`src/features/markdown` has separate parts:

- **Parser** (`parse-markdown.ts`): text to a syntax tree.
- **Front matter** (`front-matter.ts`): reads title, category, duration and tags. Broken YAML is reported, never thrown.
- **Renderer** (`markdown-view.tsx` and the files it uses): the tree to native views.
- **Checkboxes** (`list-tasks.ts`, `task-item.tsx`, `task-state.ts`): their order, and their state while an activity is open.
- **Writing Markdown** (`markdown-input.tsx`, `format-text.ts`): the template editor's text field and its toolbar.
- **Parts of a plan** (`plan-parts.ts`): finds ingredients, steps, nutrition and short facts in the tree. `task-card.tsx`, `nutrition-card.tsx` and `facts-row.tsx` draw them. What isn't recognised is drawn as usual.
- **Writing with visible formatting** (`rich-text.ts`, and `text-fields.tsx` in `src/features/editor`): the text fields of the plan editor. They work in HTML. `toRichText` and `readRichText` convert, so only Markdown is saved.
- **Parts for editing** (`markdown/blocks`): `readDoc` turns a text into blocks and `writeDoc` turns them back. A block that wasn't changed keeps its `source`, the exact characters. No React.

Safety: raw HTML is shown as text, except a mini app, which is locked in (below). Beyond that, only web, email and phone links open, and only HTTPS images, the user's own photos and online parts (below) load.

`TaskStateContext` makes checkboxes interactive. It gives the renderer the ticks and a function to call with the position of a tapped checkbox, so the renderer doesn't know how they are saved. Without it, checkboxes are read-only.

A tick must not read the text again or redraw other checkboxes. That is why `MarkdownView` and `TaskRow` use `memo`, and why `onToggle` has to stay the same function between ticks. `parseMarkdown` remembers the last document, so its tree must not be changed.

## Mini apps

A small web page that an AI wrote for a plan (decision 79). The first group has no React or phone code:

- `planning/take-mini-apps.ts`: takes their code out of an answer before anything else is read, because code can look like Markdown.
- `markdown/mini-app.ts`: writes and finds them in a text, and puts a short line in their place for the editor. `wordsOf` gives the words of a text without their code. Use it instead of `toString` wherever the words of a whole plan are needed.
- `mini-apps/mini-app-page.ts`: the page around the code, with the sealed frame, the policy, the colours and the script that reports the height.

`mini-apps/mini-app-card.tsx` shows one. It is the only place that uses `react-native-webview`, and the patch of that package blocks the network for all of its views. A mini app can only send its height, that something in it failed, and what the user did in it.

What the user did is saved through `mini-apps/entry-store.ts` for the activity in `EntriesOwnerContext`. The page in `mini-app-page.ts` sends it at most twice a second and gets it back when it starts. Without that context, such as for a template, it is kept only while the plan is on the screen. `useDatabaseQuery` doesn't read again after these changes, because a slider makes many of them.

Anything else is ignored.

## Online parts

A line such as `🌐 weather: Chiang Mai` is read by `markdown/online-part.ts` and drawn by `online/online-card.tsx` (decision 81). `services.ts` asks the websites and checks every value of their answers. `use-online.ts` asks when a card appears, keeps answers while Dayflow is open, and asks again when the internet is back. Only a text within `OnlineContext` may ask, which is around saved activities and templates.

## Library

`src/features/library` shows plans, templates and finished activities together (decision 104). `library.ts` has no React: one line for each repeat, the groups, the headings and what changed last. `library-group-page.tsx` is every group and the search. The pages are inside the tab (`src/app/(tabs)/library`), so the tab bar stays.

`item-menu.tsx` is the menu of the three dots. It stays on screen after its window closes, for the questions that follow. The actions come from `activities/use-activity-actions.tsx` and `templates/use-template-actions.tsx`, which the pages of an activity and a template use too. `activities/reuse.ts` makes a copy or a template of an activity.

## Scrolling a plan

Scroll a text that is shown by `MarkdownView` with `markdown/plan-scroll-view.tsx`. In an ordinary `ScrollView`, the plan jumps at the first touch of a mini app.

## Photos

- `markdown/photo-text.ts`: finds, adds and removes photos in a text, and changes nothing else in it. No React or phone code.
- `photo-repository.ts`: the `photos` table, and which photos nothing uses any more.
- `photos/choose-photo.ts`: Android's photo screen or the camera, and the smaller copy.
- `photos/photo-link.ts`: finds the address in what was pasted and downloads the picture, with limits. No React or phone code.
- `photos/asked-pictures.ts`: gives the pictures that an AI described their places in a text, and the address that makes each. No React or phone code.
- `photos/picture-maker.ts`: makes them one after the other, at the pace the website allows. No React or phone code. `picture-store.ts` connects it to the phone.
- `photos/photo-store.ts`: writes a photo to the cache, because Android draws from files. The database stays the source of truth, and a missing file is written again.
- `photos/photo-editing.tsx`: put around a preview, it lets the user change photos. `PhotoEditContext` tells each task to show its tile as a button.

While editing, the cover is kept apart from the text. `photo-look.ts` in `src/features/markdown` reads and writes the size and side of a photo between the words.

## Own activities

`plan-editor.tsx` in `src/features/editor` writes a new activity, changes an existing one, and changes one of an AI's answer.

- `editor-state.ts`: everything that can be done to a plan, and undo. No React.
- `block-view.tsx`: draws each part, ready to be changed. Nothing in it goes online or runs a mini app.
- `block-tools.tsx`, `sheets.tsx`, `add-sheet.tsx`: the buttons for the selected part, the fields that slide in from below, and what can be added.
- `tool-list.ts`: the mini apps that can be added, made by the same code as those of the ready-made templates.
- `plan-chips.tsx`, `more-sheet.tsx`: what is set, below the title, and the window with everything that can be.
- `start-options.tsx`: the ways to begin a new activity, which has `start`. While the AI or the Library is open on top of it, it may be closed without a question about unsaved changes.
- `sorter.tsx`: drag and drop. The list stays as it is until the finger is lifted.

`change-own.ts` in `src/features/activities` saves the text and the time in one transaction.

`plan-buttons.tsx` has a button for the time, the repeat, the reminder and Event, and `plan-sheet.tsx` the small window that each of them opens. `time-fields.tsx` has the start and the end, with `time-picker.tsx` and `day-picker.tsx` below the one that was tapped. This screen and the time screen (`plan-form.tsx`) share them. `PlanSheet` keeps a change to itself and gives it to the page once, when it closes.

## Planned times

- `src/utils/wall-time.ts`: clock times, time zones and daylight saving. No other code converts them.
- `plan.ts` in `src/features/activities`: what a plan means, and how changing one part changes the others. `isLong` decides what is a trip: a day or longer.
- `today.ts`: sorts planned activities into overdue, today and later days.
- `same-time.ts`: puts activities that share time together, and decides how many of them to fold. `SameTimeBox` draws them.
- `describe-plan.ts`: a plan as text.

These have no React or database code. `useDescribePlan` connects them to the clock, time zone and language. `useNow` updates as each minute begins, so Today changes by itself, at midnight too.

## Today

`src/features/today`. The tab shows one day. `arrange-today.ts` decides what is on the large card, what comes later and what isn't finished, and `day-progress.ts` how much of today is done. Both ask `day-of.ts` which day an activity belongs to. Whether a plan is for a later day, so that it can't be started yet, is decided only by `isForLater` in `src/features/activities/plan.ts`. None of them has React or database code. `today-plans.tsx` draws the card and the rows, `today-lines.tsx` the lines below, and `activity-sheet.tsx` their windows. The strip, the names of a day and the bar of a trip are shared with Calendar, and are in its folder.

`shown-day.ts` remembers which day is shown until the app closes. The Today tab and "Back to today" reset it, and scheduling an activity sets it to that day. `TodayPlans` uses `listCurrent`, and `OtherDayPlans` uses the items of Calendar, so both tabs always agree.

## Repeats

- `src/utils/recurrence.ts`: which dates a pattern gives. Dates only, without times or zones.
- `src/db/repositories/occurrences.ts`: one date of a repeat as an activity, and its ID. The ID is the same with and without a row, so screens and reminders don't need to know which it is.
- `src/db/repositories/series.ts`: changes to the parts of a repeat, for use inside the activity repository.
- `repeats.ts` in `src/features/activities`: joins saved activities with the dates that have no row, for Today, Calendar, overlaps and reminders. It also decides which dates count as missed, and which choices to offer when changing or deleting.

`listPlanned` and `listPlannedBetween` of the repository return only rows. Screens use the ones of `repeats`, in `activity-store.ts`.

## Summary

`src/features/summary`. Nothing here is saved.

- `summary.ts`: adds up the time and calories of a week or a month, for each category and plan. It reads planned activities with `repeats`, and those that never had a plan with `listUnplannedBetween`. An activity with several categories is divided between them by `partOf`, in whole minutes.
- `read-energy.ts`: finds the calories in a text. It only reads the lines of a table and remembers its answers, because reading every plan of a month completely would take seconds on a phone.
- `ring.ts`: divides the circle. Small parts are drawn larger than they are, so that they can be tapped. The numbers beside them are exact.
- `time-ring.tsx` is the only place that uses `react-native-svg`. After its paths have moved, that package doesn't find taps on them, so `partAt` works out the part from the place of the finger. The bars in `day-bars.tsx` are ordinary views.

## History and routines

`src/features/history`. Nothing here is saved: both are worked out from the activities and repeats.

- `history.ts`: puts finished activities under their day. `listFinished` of the repository reads them, 100 more each time the end of the list is near.
- `routines.ts`: what became of a repeat's dates, and what comes next. It uses `isMissed` and `listCurrent` from `repeats.ts`, so Today, Calendar and Routines always agree.
- Missed dates have no row, so they are found by walking back through the pattern. The search stops at the oldest date that is needed. Otherwise a routine that was never missed would be searched from its beginning every minute.
- `date-results.tsx`: the symbol, colour and word of each result.

## Calendar

`src/features/calendar`. `calendar.ts` has no React or database code: it works out which dates a view shows, turns activities into items in the phone's time zone, places a day's items on the timeline, finds the free times between them, and gives trips their lanes (`barsOf`).

- `week-pages.ts` and `use-strip-page.ts`: the weeks of the strip, and the mark below each date. `day-title.ts`: the names of a day, long and on one line.
- `night.ts`: what to say about an activity that passes midnight, on each of its two days. Today uses it.
- `use-item-look.ts` decides the colours of an activity for all three views, so they always agree.
- `useCovers` in `src/features/photos` reads the covers of all shown activities at once. Lists don't have texts, and the cover is in the text, so it reads only texts with a picture.
- `listPlannedBetween` finds everything that is under way between two times, also a trip that began long before. A repeat is always shorter than a day, so `repeats.ts` looks back only two dates.
- Activities are read by clock time, which ignores time zones. So `searchRange` asks for three extra days on each side, and the exact day is worked out afterwards.
- Day and Week have room for two activities side by side. Others are behind a "+1" button, which lists them in Day and opens the day in Week. Those still to do get the room first.
- In Week, an hour is only 25 high, so that a whole day almost fits. Its blocks are at least that tall, which is less than a touch target. A tap beside them opens the day, where everything is large.
- In Day, half an hour is as tall as a touch target and grows with the text size. Shorter activities are drawn at that height, so the "Overlaps" label comes from the times, not from the layout.
- `calendar-position.ts` keeps the view and date, so that scheduling can return to the right day. It isn't saved.

## Reminders

`src/features/reminders`. The database decides which reminders should exist, and a sync makes the phone match.

- `reminders.ts`: when each reminder is due and what it says. No React, database or notification code.
- `reminder-sync.ts`: compares the database with the phone and fixes the difference. The phone is passed in, so tests use a pretend one.
- `reminder-store.ts`: the only code that talks to `expo-notifications`. It also knows whether notifications are allowed and which reminders failed.
- `alarm.ts`: the only code that talks to our Android code for alarms. `combine-phones.ts` makes notifications and alarms look like one phone to the sync, and takes away the old one when the user changes the kind.
- `reminder-listener.tsx`: runs the sync after any change to activities or repeats, on opening, on returning to the app, and when the language or time zone changes. It also opens the activity of a tapped reminder.

An alarm (`modules/dayflow-alarm`, decision 100) rings without the app's JavaScript. `AlarmBook` keeps the alarms that are set, in Android's clock and in a file, `AlarmService` rings, `AlarmActivity` is the screen, and `AlarmNotices` the notifications. The app gives them their words and colours before each sync. An alarm that rang and wasn't answered counts as shown, like a notification in the list: starting, skipping or moving its activity ends it. "Start" opens the app, which asks once for the answer (`takeAlarmAnswer`) and starts the activity.

Screens never set a reminder themselves. They change the activity, and the sync follows.

A repeat can go on for ever, so its reminders are set for 60 days ahead, and always for its next date. Android refuses more than 500 alarms from one app, so only the nearest 300 are set. Opening Dayflow sets the next ones. If it isn't opened, a last reminder that asks for it arrives a day before the first one that would be missing (`selectReminders`).

The phone's own list isn't proof that a reminder will arrive: Android drops the alarms of an app that is force-stopped, but `expo-notifications` still lists them. So opening or returning to the app sets them all again. Setting one with the same ID replaces it.

After a restart, `expo-notifications` sets future reminders again without opening Dayflow, once the phone has been unlocked. It removes any whose time has passed.

### Ready-made templates

`src/features/templates/ready/`:

- `en.ts` and `th.ts`: the texts. A test checks that both have the same parts, and that every line and every mini app is understood.
- `tools.ts` and `tool-kit.ts`: twelve functions that write a mini app as one complete page. It is copied into the text of a template, so it is like one from an assistant and can be shared. `tools.test.ts` runs them all.
- `ready-templates.ts`: gives each one an ID that never changes, and compares them with the Library. A new template needs a new key at the end of `KEYS`.
- `ready-list.tsx`, `ready-preview.tsx`, `ready-banner.tsx`: the screens `/template/ready` and `/template/ready/[id]`.

Search leaves out the code of the first mini app of a text (`containsInPlan` in `src/db/contains.ts`).

## Import and export

`src/features/files`. The first group has no React, database or phone code:

- `details-block.ts`: reads and writes the lines between the two `---` at the top of a file.
- `file-format.ts`: a template or an activity as Markdown, and back. The format is in [DATA_MODEL.md](DATA_MODEL.md).
- `zip.ts`, `file-names.ts` and `read-sources.ts`: ZIP files, safe names, limits, and what is wrong with a file that can't be used.
- `compare-templates.ts`: what is new, already in the Library or different.
- `plan-from-file.ts`: the time to suggest for an activity from a file.

`file-transfer.ts` opens the Share Sheet and Android's file and folder screens. `use-import.ts` reads what was chosen and opens the right screen. **Nothing is saved before the user taps Save or Import there.** What was read waits in `pending-import.ts`, in memory only.

Another app can send text or files. `src/app/+native-intent.ts` hears about it and `share-listener.tsx` opens the import on top of the current screen, so unsaved text stays. The listener also looks when Dayflow opens or returns, because a share that comes while the app is starting isn't announced. Shared text is never passed to `getResolvedSharedPayloadsAsync`, which opens links on the internet.

## Plan with AI

`src/features/planning`. Dayflow never calls the user's AI: they give the text to an AI app through Android's list of apps, or copy it, and paste the answer. The first group has no React or phone code:

- `schedule-prompt.ts` and `busy-times.ts`: the prompt, and the times in it. Busy times never have titles.
- `read-answer.ts`: finds the activities in whatever was pasted, or says why there are none.
- `read-values.ts`: one date, time, reminder or repeat. What isn't clear is reported, never guessed.
- `schedule-rows.ts`: an activity of an answer as something the user can check, with what is wrong or unsure about it.

The screens are `plan-with-ai.tsx` (with `get-answer.tsx` as its second step), `check-answer.tsx` and `edit-row.tsx`. The last one uses the normal editors with `isDraft`. The pasted answer waits in `planning-store.ts`, in memory only. **Nothing is saved before the user taps Save**, and `scheduleAll` of the activity repository then saves all of it or none.

An answer is text from outside. It can only add activities. Its size is limited, and links to pictures are taken out because showing one asks a website for it. Described pictures, such as `![a bowl of oats](picture)`, get a place, and are made after the user saved. Long lines are never matched against the patterns, which keeps reading fast.

`useAiClipboard` has the copying and pasting for this and for the template editor.

## Backup

`src/features/backup`. The first group has no React or phone code:

- `backup-files.ts`: names of copies, and which ones are no longer needed.
- `backup-state.ts`: what is remembered about backups on this phone, and when Today shows a notice.
- `backup-runner.ts`: one backup. The folder is passed in, so tests use a pretend one.

`backup-store.ts` connects them to the phone. `backup-listener.tsx` backs up 3 seconds after opening and when the user leaves. Nothing is written if the data is the same as in the last copy, which is compared by a SHA-256 fingerprint.

Android can close the app at any moment. So a new file is written and read back before an older one is deleted. The name of a file being written is saved first, and the next run removes it if it wasn't finished.

Android remembers the permission for a chosen folder until the folder is moved or deleted. `expo-file-system` asks for that itself. A folder is tried out when it is chosen: files must be saved and found again by name, which not every cloud app can do.

`src/db/database-copy.ts` checks a copy, and `saved-copy.ts` opens and restores it. A copy is opened in memory, checked and upgraded there before the user is asked, so a bad file never touches the current data. What is in the app is kept first. SQLite's backup then replaces the database in one step, and the app restarts.
