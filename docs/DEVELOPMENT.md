# Development

## Requirements

- Node 26 LTS and pnpm 12
- Android Platform Tools (`adb`)
- An Android phone with USB debugging on, or an emulator

```powershell
winget install OpenJS.NodeJS.LTS pnpm.pnpm Google.PlatformTools
```

Open a new terminal afterwards so it picks up the new `PATH`.

## Run on a phone

1. Connect the phone by USB, unlock it, and allow USB debugging for this computer. `adb devices` should list it as `device`.
2. Run `pnpm android`. The first run installs Expo Go for SDK 57 on the phone.

"Failed to resolve the Android SDK path" is only a warning: Expo falls back to `adb` on the `PATH`.

The Play Store version of Expo Go may be for a newer SDK, which can't open this project.

## Commands

| Command                                    | Purpose                                      |
| ------------------------------------------ | -------------------------------------------- |
| `pnpm start`                               | Start the dev server (`-c` clears the cache) |
| `pnpm typecheck`, `pnpm lint`, `pnpm test` | Checks                                       |
| `pnpm format`                              | Format all files                             |
| `pnpm db:generate --name=add_templates`    | Create a migration after changing the schema |
| `pnpm db:check`                            | Check migrations for conflicts               |
| `pnpm dlx expo-doctor`                     | Check dependency versions and configuration  |

## Expo Go's floating button

The round gear is Expo Go's, not Dayflow's, and can cover the Save button. Drag it away, or turn it off in the menu it opens. If a text field isn't focused, typing "r" on a connected keyboard reloads the app.

## Changing the database

1. Edit `src/db/schema`.
2. Run `pnpm db:generate --name=...` and read the SQL.
3. Restart with `pnpm start -c`. Migrations are inlined by Babel, so Metro can otherwise serve an old one.

## Dependencies

- Add Expo and React Native packages with `pnpm expo install`.
- pnpm blocks install scripts unless they're listed under `allowBuilds` in `pnpm-workspace.yaml`.
- `overrides` in the same file pins `react-dom` and `@react-native/metro-config`. Update both when upgrading Expo.
- Stay on ESLint 9 until Expo's lint plugins support 10.
