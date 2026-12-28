# Decisions

## 1. Expo SDK 57 with NativeWind 4 (2026-12-28)

SDK 58 is the newest stable release, but NativeWind 4 has no documented testing on it, and NativeWind 5 is a release candidate with possible open bugs in CSS-variable colours, which our themes use. SDK 57 with NativeWind 4.2.7 is a stable, documented pair.

**Cost:** a later upgrade to a newer SDK, NativeWind 5 and Tailwind 4. Keeping styles on tokens limits the work. Revisit when NativeWind 5 is stable.

## 2. Drizzle 0.45, not the 1.0 release candidate (2026-12-28)

0.45 is the stable release. Drizzle's Expo guide now installs the release candidate, so its instructions may not match ours.

## 3. Routes in `src/app` (2026-12-28)

The specification had `app/` at the root. Expo's current template uses `src/app`, which keeps all source in one folder.

## 4. Synchronous transactions through one helper (2026-12-28)

Drizzle's Expo driver commits when the callback returns, so writes awaited inside an async callback would land outside the transaction. `runInTransaction` rejects async callbacks by type and at runtime.

## 5. Hoisted `node_modules` (2026-12-28)

NativeWind and some React Native tools expect packages at the top level, and Windows long paths are off by default. The cost is that code could import a package missing from `package.json`.

## 6. Repository tests on Node's built-in SQLite (2026-12-28)

`src/test/test-database.ts` puts `node:sqlite` behind the few expo-sqlite methods Drizzle uses. Tests cover the real migrations and queries with no extra dependency. It copies expo-sqlite's habit of leaving a statement open after its first row, which caused a failed migration on the phone during M0. It isn't the device's SQLite build, so device testing is still needed.

## 7. Own typed translations, not an i18n library (2026-12-28)

Two languages and simple strings don't need one yet. A missing Thai string is a type error. Reconsider when plurals or more languages arrive.

## 8. Thai dates use the Buddhist era (2026-12-28)

This is the Thai convention, and it's set explicitly so it doesn't depend on the device. A setting could be added later.

## 9. Zustand and later-milestone packages not installed yet (2026-12-28)

M0 has no temporary UI state to share. Packages are added when first used.

## 10. Own Markdown renderer on `mdast-util-from-markdown` (2026-12-28)

This is the parser beneath `remark-parse`, without the plugin system we don't need. Our own renderer allows real checkboxes, image placeholders and native styling. The cost is that we maintain the renderer.

## 11. Form fields win over front matter (2026-12-28)

Pasting fills in empty fields from the front matter. After that the two can differ, and the app uses the fields. The Markdown is never rewritten to match. Export (M6) will need to update the front matter.

## 12. Search with LIKE, not full-text search (2026-12-28)

SQLite's default full-text tokenizer splits on spaces, which Thai doesn't use between words. LIKE finds any part of the text and is fast enough for a personal library.

## 13. Markdown as the only text format (2026-12-28)

Every major AI assistant writes it, it has checklists, and it's safe to display. HTML could be converted on import in M6.

## 14. Samples are added on request (2026-12-28)

A button on the empty Library adds them, so deleted samples never come back by themselves.

## Planned

- **Exact alarms:** Android 14+ denies them by default. Decide on the permission in M5, which will need a development build.
