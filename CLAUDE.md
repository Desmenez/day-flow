# Dayflow

Personal life planner: schedule an activity, get reminded, open it, and work through its Markdown checklist. Built for personal use first, with room to become a commercial product.

**Status:** M0 (foundation), M1 (Activity Library), M2 (Activity Execution), M3 (Today and scheduling) and one-time reminders are done, which completes the MVP. M4 (Calendar), activities written without a template, M5 (Repeating reminders and recurrence), M6 (Markdown import and export, without pictures), M7 (Routines and history), M8 (Backup, without sync) and M9 (Plan with AI, by copy and paste) are done too. Richer plans (cards for ingredients, steps and nutrition), the user's own photos in plans, mini apps and online parts (decisions 79 to 81) came after M9. All of it is in the installed app. See `docs/ROADMAP.md`.

## Working agreement

- One milestone at a time. Don't start the next one, or build parts of it early, without the owner's approval.
- Don't silently change requirements. Explain the trade-offs before a significant change and record the outcome in `docs/DECISIONS.md`.
- At the end of a milestone, add its report to `docs/ROADMAP.md` and update this file.
- Never move or delete a user's activities without their approval, in code or in product behaviour.

## Product principles

Local-first, offline-first, Markdown-first, Android-first. Fast, minimal, no account, no backend. Users own their data.

## Stack

Expo SDK 57, React Native 0.86, strict TypeScript, Expo Router, NativeWind 4 (Tailwind 3), Expo SQLite, Drizzle 0.45, pnpm. Install Expo packages with `pnpm expo install` so versions match the SDK.

## Checks

```
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test
pnpm db:check
```

## Conventions

- **Layers:** `src/app` (thin routes) → `src/features/*` → `src/db/repositories` → SQLite. Domain logic is plain TypeScript with no React or database imports.
- **SQLite is the only source of truth.** Zustand, when it's added, holds temporary UI state only.
- **Transactions:** use `runInTransaction` with synchronous queries only. Drizzle's Expo driver commits before an async callback finishes.
- **Statements that return rows** (including `PRAGMA journal_mode`) must use `.all()`, never `.run()`. On the device, `.run()` leaves them open and the next commit fails.
- **Migrations:** edit `src/db/schema`, run `pnpm db:generate --name=...`, commit the result. Never edit a migration that has shipped. Clear Metro's cache afterwards (`pnpm start -c`).
- **Checkbox order:** an activity's ticks are saved by the checkbox's place in the document. Changing the order in `listTasks` would move the ticks of saved activities.
- **Activities are copies.** A template changes its copies only through "Update from template". The user can edit any activity that isn't finished; a copy whose text was edited becomes the user's own (`isOwn`, `template_revision` 0) and no longer follows its template (decision 104). Changing only the time keeps the link. Finished ones never change.
- **Markdown is the only saved format.** The plan editor (`src/features/editor`) changes blocks, which only `readDoc` and `writeDoc` in `src/features/markdown/blocks` read and write. Change a block with `changeBlock`: it drops `source`, the exact characters of a block that wasn't touched. The text fields inside a block work in HTML; convert with `rich-text.ts`. New kinds of blocks need a test that reading and writing changes nothing.
- **Cards are recognised, never saved.** `plan-parts.ts` finds ingredients, steps and nutrition in ordinary Markdown. What it doesn't recognise must still be shown. When it changes, change the prompts in `ai-prompt.ts` and `schedule-prompt.ts` with it.
- **Mini apps** are web pages from an AI's answer, saved in the text as a code block named `html mini app: Title` (`mini-app.ts`). They must never go online or get anything of the plan: only `mini-app-card.tsx` may use the web view, and all four locks of decision 79 stay. Scroll plans with `PlanScrollView`, or they jump at the first touch of a mini app. For the words of a text, use `wordsOf`, not `toString`, or their code is taken for text.
- **What a mini app remembers** is in `mini_app_entries`, by the ID of the activity. Whatever deletes an activity or gives it another ID has to do the same with its entries (`mini-app-entries.ts`). Never change `miniAppId` or the names of fields in `mini-app-page.ts`: saved entries would be lost.
- **Online parts** are lines such as `🌐 weather: Chiang Mai`. Only `src/features/online` asks those websites, only within `OnlineContext`, and only with the words of the line. Keep their names and credits on the card, because their rules ask for it. Change `online-part.ts` and the prompt together.
- **Photos** are in the database and in the text as `![](photo:ID)`. Between the words one can have a size and side as its title (`photo-look.ts`). Change them in a text only with `src/features/markdown/photo-text.ts` or as blocks, and take the cover out with `splitCover` before showing or editing a text. A photo at the top with the full width is the cover (decision 101). Put a cover above a text with `addCover`, which keeps a photo that is already there. Files in the cache are only for drawing. A picture that an AI asked for has its ID before it exists, so a text never changes when it arrives (`asked-pictures.ts`). New places that store a text have to be added to `listUsed` in `photo-repository.ts`, or their photos are deleted.
- **Planned times** are clock times with a time zone, never UTC. Convert them only with `src/utils/wall-time.ts` and `planMoments`. "Now" and "overdue" are calculated, never saved.
- **Plans change only in the activity repository** (`schedule`, `changePlan`, `startPlanned`, `undoStart`, `skip`, `reopen`, `delete`), because reminders follow every change there.
- **Dates of a repeat aren't saved** until one is started, skipped or changed by itself. For lists, use `repeats` in `activity-store.ts`: `listPlanned` and `listPlannedBetween` of the repository return only saved ones. The ID (`occurrenceId`) is the same either way.
- **An edit of a repeat is for all dates to come**, without a question (decision 107). `editedFrom` in `repeats.ts` decides from which date. Only deleting asks.
- **A change to a repeat never touches earlier dates.** It ends one part and begins another, in `src/db/repositories/series.ts`. Repeat rules are read and written only by `src/utils/recurrence.ts`.
- **Import never saves by itself.** `src/features/files` reads files and opens a screen where the user checks them. Export never changes the text, only the details at the top. When the file format changes, old files must still be read (`docs/DATA_MODEL.md`).
- **Shared text is never resolved** with `getResolvedSharedPayloadsAsync`: for a link, that opens it on the internet. Only files are.
- **Library** (`src/features/library`) lists what the repositories have and saves nothing itself. A repeat is one line (`onePerRepeat`). What can be done with an activity or a template is in `use-activity-actions.tsx` and `use-template-actions.tsx`, for its own page and for the Library.
- **History and routines are calculated**, never saved, in `src/features/history`. Whether a date was missed is decided only by `isMissed` in `repeats.ts`.
- **Several categories:** `categoryId` is the main one, for the icon and colour, and `moreCategories` has the others as one text with commas, because rows and templates are compared with `===` (decision 111). Read and change them only with `category-choice.ts`, and search with `inCategory`. Whatever copies `categoryId` has to copy both.
- **The summary is calculated**, never saved, in `src/features/summary` (decision 108). A plan belongs to its planned day there, as on Today. `minutesOf` decides how long something took, and `readEnergy` finds its calories.
- **Backups:** only `backup-runner.ts` writes and deletes automatic copies. It writes and checks the new one before deleting an older one, and deletes only names that `backup-files.ts` made. What it remembers belongs to the phone, so it is in `expo-sqlite/kv-store` and never in the database.
- **Plan with AI:** Dayflow never calls the user's AI. It sends only two things anywhere, and only for a plan that was saved: the few words of a picture that an answer asked for (decision 78), and the words of an online part (decision 81). The user gives the prompt to an AI app through Android's list of apps, or copies it (decision 98). The prompt shown has to be exactly what is given, and never has titles, notes, ticks or history. Answers are text from outside: they can only add activities, after the user checked them. When the format changes, change `schedule-prompt.ts` and `read-answer.ts` together, and keep reading old answers. Anything not every activity needs belongs under "Optional parts" in the prompt, never in its format, because assistants copy the format (decision 82).
- **Overlaps** are calculated in `src/features/activities/overlaps.ts`, never saved. They warn and never block. Two blocks side by side in Day view don't always overlap, because short ones are drawn taller.
- **What the calendar shows** (view and date) is in `calendar-position.ts`. An empty date means today.
- **Reminders** are worked out from the activities. Only `src/features/reminders/reminder-store.ts` schedules or cancels them.
- **Alarms** ring from our own Android code in `modules/dayflow-alarm`, which never knows about activities. Only `alarm.ts` in `src/features/reminders` talks to it. It has no automatic tests, so try changes on a phone.
- **Two apps:** test new work in Dayflow Test (`app.dayflow.planner.test`, built with `DAYFLOW_TEST=1`); the owner's data is in the installed app (`app.dayflow.planner`). Expo Go can't open the writing screen. `android/` is generated, holds one of the two at a time and isn't in Git, so change native settings in `app.json` or `plugins/`, and use `prebuild --clean` when switching. Never commit the signing key. See `docs/DEVELOPMENT.md`.
- **Don't turn off `usePreventRemove` while its screen is closing.** The header then updates on a closed screen, which crashes the installed app. Use `useConfirmDiscard`.
- **Styling:** design tokens only, from `src/theme/palette.json`. No raw colours in components. Class names must be complete strings so Tailwind can find them.
- **Text style:** set size, weight and colour with the `variant` and `tone` props of `Text`, never with classes. Competing classes are resolved by stylesheet order, not by the order written.
- **Text:** every user-facing string goes in both `src/i18n/en.ts` and `th.ts`. Dates go through `src/utils/format-date.ts`.
- **Touch targets** are at least 48dp (`min-h-touch`).
- No `any`. Handle loading, empty and error states. Test domain logic and repositories (`src/test/test-database.ts` runs them on real SQLite).

## Docs

`PRODUCT`, `ARCHITECTURE`, `DATA_MODEL`, `DESIGN_SYSTEM`, `DEVELOPMENT`, `DECISIONS` and `ROADMAP`, all in `docs/`. Keep them in step with the code.
