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

## Planned: Markdown (M1–M2)

Three separate parts: a parser (`remark-parse` and `remark-gfm`, producing a syntax tree), a React Native renderer with read-only and interactive modes, and checklist storage. The renderer reports a tap; it doesn't know how progress is saved.

## Planned: notifications (M5)

The database decides which reminders should exist. A reconcile step compares that with what the operating system has scheduled and fixes the difference.
