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

## Install the real app

Dayflow on the phone is a release build. It works without this computer and keeps its own data, separate from Expo Go.

You need Java 17, the Android SDK (platform 36, build tools 36.0.0 and 35.0.0, NDK 27.1.12297006 and CMake 3.22.1), and the environment variables `JAVA_HOME` and `ANDROID_HOME`.

You also need the signing key. `signing.properties` and its key file are in `../signing`, outside this repository, or wherever `DAYFLOW_SIGNING` points. Never commit them. **Keep a spare copy of that folder:** Android only accepts updates signed with the same key, and uninstalling the app deletes its data.

1. Raise `android.versionCode` in `app.json`.
2. Generate the native project. Repeat this only after changing `app.json`, a plugin or a native package:

   ```powershell
   pnpm expo prebuild --platform android --no-install
   ```

   This changes the `android` script in `package.json`. Undo that.

3. Build and install over the current app, which keeps its data:

   ```powershell
   cd android; .\gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a; adb install -r app\build\outputs\apk\release\app-release.apk
   ```

`android/` is generated and not in Git. Change native settings in `app.json` or `plugins/`, never there.

## Reminders on vivo phones

With its default battery setting, OriginOS 6 freezes Dayflow about 10 seconds after you leave it and deletes all of its alarms, so reminders don't arrive. Android gives the app no way to see this. Choose App info → Battery usage → Background power control → **Allow background power usage**, once for each phone.

To check, send a test reminder from Settings, leave the app for 30 seconds, and run `adb shell dumpsys alarm`. The reminder should still be listed as `expo.modules.notifications.NOTIFICATION_EVENT`. If it was deleted, it's in the removal history with `Reason=frozen`.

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
