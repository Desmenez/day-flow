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

- `useDatabaseQuery` reads synchronously and reads again after any change to the database. Screens never keep their own copy of saved data. The template editor is the exception: it holds a draft until the user saves.

## Markdown

`src/features/markdown` has separate parts:

- **Parser** (`parse-markdown.ts`): text to a syntax tree.
- **Front matter** (`front-matter.ts`): reads title, category, duration and tags. Broken YAML is reported, never thrown.
- **Renderer** (`markdown-view.tsx` and the files it uses): the tree to native views. Read-only for now.
- **Writing** (`markdown-input.tsx`, `format-text.ts`): the text field and its toolbar.

Safety: raw HTML is shown as text, only web, email and phone links open, and only HTTPS images load.

**Planned for M2:** an interactive mode. The renderer will report a tap without knowing how progress is saved.

## Planned: notifications (M5)

The database decides which reminders should exist. A reconcile step compares that with what the operating system has scheduled and fixes the difference.
