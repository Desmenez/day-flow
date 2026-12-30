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

## 15. Activities keep their copy when the template changes (2026-12-28)

Agreed with the owner. Nothing changes without the user asking: an activity in progress offers "Update from template", and a finished one never changes. The cost is one more tap to get the new version.

## 16. Table named `activities`, not `scheduled_activities` (2026-12-28)

Activities can be started without a schedule. M3 adds the planned time to the same table.

## 17. Ticks are saved by position (2026-12-28)

Within one activity the text doesn't change, so position identifies a checkbox exactly, even with duplicated or nested steps. The risk is a parser upgrade that changes the order, which a test guards against.

## 18. Uncertain matches lose their tick (2026-12-28)

When an activity is updated, a reworded step starts unticked. Showing a step as done when it may not be is worse than ticking it again.

## 19. Reopen instead of confirmation dialogs (2026-12-28)

Complete and Skip act at once because Reopen undoes them. Updating and deleting can't be undone, so they ask first.

## 20. One-time reminders right after M3 (2026-12-28)

Agreed with the owner. The core loop needs reminders, and reminders need a scheduled time. (This first said that exact alarms need a development build. They don't: see 26.)

## 21. Planned times keep their moment when travelling (2026-12-28)

Agreed with the owner. The clock time and its time zone are saved, and other time zones show the converted time with the original beside it. This is right for meetings and reminders, and less natural for habits such as dinner.

## 22. Every planned activity has a time (2026-12-28)

Agreed with the owner. Reminders need one. To take an activity off the schedule, the user deletes it. A "sometime" list could be added later.

## 23. Overdue from the end, not the start (2026-12-28)

An activity planned for 18:00–19:00 isn't late at 18:05. Between start and end it's marked "Now".

## 24. Expo UI's date and time dialogs (2026-12-28)

`@expo/ui` was already installed by Expo Router, works in Expo Go, and follows the app's theme. `@react-native-community/datetimepicker` would be another package with an older look. We use the phone's own colours, because our accent made the selected number hard to read.

## 25. Fixed and flexible wait for M4 (2026-12-28)

Agreed with the owner. Nothing would use them before rescheduling exists. (Changed by 33.)

## 26. Dayflow is its own installed app (2026-12-28)

Agreed with the owner. Expo Go can show local reminders, and exact ones if the user allows "Alarms & reminders" for it. But it loads Dayflow from the development computer, so a reminder tapped away from home may not open anything. A release build contains everything it needs. Expo Go stays as the place to try changes.

The app is built on the owner's computer, which is free and needs no account. Its permanent ID is `app.dayflow.planner`. Changing the ID would make a separate app with no data.

## 27. `USE_EXACT_ALARM` for reminders (2026-12-28)

Android grants it when the app is installed, so there is no second permission to ask for. The other choice, `SCHEDULE_EXACT_ALARM`, is denied by default on Android 14+ and has to be turned on in settings. Google Play accepts `USE_EXACT_ALARM` only for alarm, timer and calendar apps that show event notifications, so check this again before publishing. On Android 12 it doesn't exist, and reminders there can be late.

## 28. Reminder as a column, not a table (2026-12-28)

Each activity has at most one reminder, so `activities.reminder_minutes` is enough. It needs no extra writes to stay correct when an activity changes. If M5 needs several reminders for one activity, a table can be filled from this column. (M5 kept one reminder.)

## 29. Copies made by hand before M8 (2026-12-28)

Agreed with the owner. The two copy buttons were needed to leave Expo Go, and they stay because there is no other backup until M8. A copy replaces everything; it doesn't merge.

## 30. No Android backup (2026-12-28)

Agreed with the owner. `allowBackup` is off, so Android doesn't send Dayflow's data to the user's Google account. The cost is that losing the phone loses everything except copies saved elsewhere.

## 31. Ask for notifications when a reminder is saved (2026-12-28)

The question makes sense at that moment. Android stops showing it after two refusals, so Dayflow can ask on each save without nagging. After that, the activity and Settings show that notifications are off, with a button to Android's settings.

## 32. vivo's battery setting is explained, not worked around (2026-12-28)

With its default setting, the owner's vivo phone (OriginOS 6) deletes an app's alarms about 10 seconds after the app is left. The owner allowed background power usage for Dayflow, and the alarms then stayed. We found no way for the app to read that setting, so Settings explains it on vivo phones and offers a test reminder. Alarm-clock alarms might survive without it, but they need our own Android code, show an alarm icon in the status bar, and weren't tested on this phone.

## 33. No fixed or flexible in M4 (2026-12-28)

Agreed with the owner. This changes 25. The user moves every activity, so the label would do nothing, and it needs a database change and one more choice for each activity. It fits better when Dayflow can suggest new times.

## 34. No dragging in the calendar (2026-12-28)

Agreed with the owner. Dragging competes with scrolling and swiping, can move an activity by accident, and is hard with large text or a screen reader. Three shortcuts on the time screen cover small moves.

## 35. Week is a list (2026-12-28)

Replaced by 89. Agreed with the owner. Seven columns on a phone are about 50dp wide, too narrow for Thai or large text.

## 36. The calendar shows only planned times (2026-12-28)

Agreed with the owner. An activity started without a plan isn't shown, because the calendar is the plan. M7 adds history.

## 37. Own calendar views, not a library (2026-12-28)

Buddhist years, our colours, 150% text and the overlap rules would need changes to any library, and it would have to keep up with Expo. The views are small because the dates and layout are plain, tested functions. Swiping uses `react-native-gesture-handler`, which was already installed.

## 38. Activities without a template (2026-12-28)

Asked for by the owner, who wanted to schedule without the Library. They are ordinary activities with `template_revision` 0, which no template has, so the database doesn't change. An empty `template_id` alone isn't enough, because deleting a template also empties it.

The + buttons now open the writing screen, and the Library is one tap further. The activity's text can be changed until it is finished. Copies of templates still can't, because "Update from template" would overwrite the changes.

## 39. Visible formatting while writing, still saved as Markdown (2026-12-28)

The owner asked for rich text. `react-native-enriched-html` is a native editor with real checkboxes. We tried it with a Thai keyboard before finishing the feature, and vowels, tone marks and bold were right.

The editor works in HTML. We convert it to Markdown on saving, so there is still one stored format (13), and checklists, reminders and copies work as before. The Library keeps its Markdown editor, because templates must be preserved exactly and the visual editor can't hold everything Markdown can.

Limits we accept: no lists inside lists, and Android's undo can remove formatting (reported to the editor's makers, not tested by us). After Ctrl+A on a connected keyboard, the on-screen Enter key stops making new lines until the screen is reopened. "Select all" by touch works.

## 40. Dayflow Test for trying changes (2026-12-28)

Agreed with the owner. Changes 26: Expo Go can't run the editor. A separate app with its own ID keeps the owner's data safe while something is being tried, and reminders work in it. The cost is a native build after changing native packages.

## 41. A repeat is a series of parts, not saved dates (2026-12-28)

Agreed with the owner: past dates never change, and "this and later" can change everything after them. With one row for each repeat, that needs copies of the past. With parts, the past is simply another part. The plan spoke of one table; the parent table `recurrence_series` was added so that activities and deleted dates still belong together when a repeat has several parts.

This also changes the first sketch in the data model. A date is known by its original date, not its start time, so its time can change. Reminders don't save activities, because hundreds of rows that nobody touched would have to follow every change.

## 42. Our own small repeat rules (2026-12-28)

Agreed with the owner. The `rrule` package does far more than our four patterns, and its work with time zones doesn't match ours. We save standard RFC 5545 rules, so a later export or import can use them. Not included: "the first Monday", "after 10 times" and several times a day.

## 43. Only the latest missed date stays on Today (2026-12-28)

Agreed with the owner. Otherwise a daily activity that wasn't started for a week would fill Today with seven overdue rows. Nothing is deleted: missed dates stay in Calendar.

## 44. Reminders for 60 days, and at most 300 (2026-12-28)

Agreed with the owner. Android has a limit on alarms, and a repeat without an end has no last one. We didn't add a background task: vivo's battery setting stops those too, and opening the app is enough. One reminder says so before the others run out.

## 45. No pictures in M6 (2026-12-29)

Agreed with the owner. This changes the M1 report, which promised relative images and cover photos in M6. Pictures need their own storage, a database change and a place in "Save a copy". Files with pictures are imported without them, and the app says how many were left out.

## 46. A ZIP has templates only (2026-12-29)

Agreed with the owner. Activities go in and out one at a time, because each needs its time checked. "Save a copy" is still the way to keep everything.

## 47. Ask when an imported template is different (2026-12-29)

Agreed with the owner. The app can't know which one is newer, so "Keep both" is chosen first and "Update mine" is one tap away. Exported files have the template's ID, so the same template is recognised even after its title changes.

## 48. Receiving with `expo-sharing` (2026-12-29)

Agreed with the owner. It avoids our own Android code, but its receiving part is still marked experimental. It can't read a `.txt` file sent from another app, or open a file from a file manager's "Open with". The app then points to "Import files", which reads both.

## 49. `fflate` for ZIP files (2026-12-29)

Small, without native code, and it gives each file's size before unpacking, so a harmful ZIP is refused early.

## 50. `expo-document-picker` for choosing files (2026-12-29)

Not in the plan, which named two new packages. The picker of `expo-file-system` gives a number instead of the name for files from Downloads or Drive, and Dayflow uses the name as the title when a text has none. It is Expo's own package.

## 51. A file of a repeat has its usual time (2026-12-29)

If only one date of a repeat was moved, a file with the moved time and the pattern would move the whole repeat when imported. So the file has the time from the repeat.

## 52. A routine is a repeat with its results (2026-12-29)

Agreed with the owner. Repeats could be found only through one of their dates, and nothing showed whether they were kept up. The other choice, several templates done in order, needs new tables and screens, and one template with a checklist already does most of it.

## 53. History opens from Today, not from a fifth tab (2026-12-29)

Agreed with the owner. Five tabs get tight with large Thai text, and History isn't needed every day.

## 54. "9 of the last 12", not streaks (2026-12-29)

Agreed with the owner. One missed day would set a streak back to zero, and a count of dates also works for weekly and monthly routines.

## 55. Ended routines stay in the list (2026-12-29)

Deleting the upcoming dates of a repeat keeps its past, so the routine moves to "Ended" instead of disappearing. They are folded, and can't be removed from the list yet: that would also take missed dates out of Calendar.

## 56. Automatic backup without sync in M8 (2026-12-29)

Agreed with the owner. Sync keeps two devices the same, and there is one phone. It would need an account or a service, and rules for changes made in two places. IDs are still UUIDs, so it can be added later.

## 57. Copies in a folder on the phone, chosen once (2026-12-29)

Agreed with the owner. It is free, needs no account and works offline, and the installed packages can already do it. Signing in to Google Drive from Dayflow needs a Google project and internet. Android's own backup stays off (30): it may never run, and the app can't show whether it did.

**Cost:** these copies are lost with the phone. So Today reminds the user once a month to send one somewhere else, which can be turned off. Android doesn't say whether a file was really sent, so the month starts again when the Share Sheet has been open.

## 58. Backing up when the user leaves the app (2026-12-29)

A timer isn't reliable, because the owner's phone stops background work (32). Leaving the app is also when the data has just changed. If Android closes Dayflow too soon, opening it again catches up.

## 59. Which copies are kept (2026-12-29)

Agreed with the owner: the last copy of each of the last 7 days with a change, and the last one of each of 3 months before them. A mistake that is noticed late can still be undone, and the folder stays small. Only files with the exact name Dayflow gives to automatic copies are ever deleted.

The newest automatic copy that was already in the folder when it was chosen is never deleted, because it may be from the user's old phone. An app without any data makes no backup, so a new installation can't replace good copies.

## 60. No password on copies (2026-12-29)

Agreed with the owner. A forgotten password would mean that the data is gone. The cost is that anyone who can open the folder can read the copies.

## 61. A restore keeps what was there (2026-12-29)

What was in the app before each of the last 5 restores stays in the app's own storage and is in the same list. One isn't enough: trying two copies after each other would lose the data the user started with.

## 62. The backup folder isn't saved in the database (2026-12-29)

The folder and the last result belong to this phone. In the database, a copy would bring them along to another phone, and saving them would count as a change to back up. They are in `expo-sqlite/kv-store`, a small separate file.

## 63. No backup straight to Google Drive (2026-12-29)

Decided by the owner. Google Drive does appear in Android's folder screen on the owner's phone, but its addresses hide the names of files, which Dayflow needs to know its own copies. Supporting it needs our own Android code, and we never tried whether Drive accepts the files. Dayflow says that such a folder can't be used. "Send or save a copy" can still send a file to Drive.

## 64. `expo-document-picker` also for choosing a copy (2026-12-29)

"Choose a file" did nothing on the phone. The picker of `expo-file-system` reports every error as cancelled, so the cause stayed hidden. The picker from decision 50 works and gives its errors.

## 65. AI by copy and paste (2026-12-29)

Agreed with the owner. It is free, works with any AI, and needs no account, key or server. The user sees everything that leaves the phone. An AI inside the app would need a paid service with a key to protect, and a model on the phone is large and weak in Thai.

**Cost:** more taps, and the user has to change apps twice.

## 66. The answer is Markdown, not JSON (2026-12-29)

One missing comma makes a JSON answer unreadable, and so does an answer that was cut off. With one heading and one line for each detail, the complete activities can still be used, and the user can read the answer too. The prompt asks for a last line, `end of schedule`, so Dayflow knows whether anything is missing.

## 67. Unclear dates and times are not guessed (2026-12-29)

05/01/2027 is 5 January in Thailand and 1 May in the United States. A wrong guess would look right and be noticed too late. The user picks the date, and the activity can't be saved before that.

## 68. Busy times without titles, off at first (2026-12-29)

Agreed with the owner. An AI only needs to know when the user is busy. Each time can be left out. Moving activities that are already planned was left out of M9, because the AI would need their titles.

## 69. Plans with descriptions, nutrition and explained steps (2026-12-29)

Asked for by the owner, whose AI plans had only checkboxes. The prompt had asked for that, partly because the visual editor can't hold tables. Now it asks for everything needed to do the activity, and for nothing extra when it is something simple like a call. The first line stays `dayflow: schedule 1`, because old and new answers can both be read.

**Cost:** answers are longer, and AIs differ more in what they write. Nutrition numbers are the AI's estimates, and the app says "estimated".

## 70. The look comes from ordinary Markdown (2026-12-29)

Cards for ingredients, steps and nutrition are recognised from the text: "name — amount — kcal", a bold step with its explanation on the next line, and a table with energy and protein, carbs or fat. There is no database change and no format of our own, so files, backups and other apps still work. It also applies to plans that were saved before.

**Cost:** an AI that writes it differently gives an ordinary list or table. Nothing is left out then.

An emoji stands where the owner's example had a photo. Photos need their own storage (decision 45) and are the next step.

Words the app adds inside a plan, such as "Step 1", follow the plan's language and not the phone's. Otherwise one line would mix Thai and English.

## 71. Two editors for own activities (2026-12-29)

The visual editor would turn a table or an explained step into plain lines, and the app only warned about it. Now such a text opens as Markdown, with a preview, and is saved exactly as written. This changes decision 39 for these texts only.

**Cost:** the user sees the formatting signs of these plans while changing them.

## 72. Photos in the database (2026-12-29)

Agreed with the owner. This completes what decision 45 left out. A copy stays one file with everything, and restoring it can't leave photos behind. Dayflow saves its own smaller copy as WebP, at most 1280 pixels for a cover and 640 for a task, so the original can be deleted from the gallery. Drawing the photo again also leaves out where it was taken.

**Cost:** every copy has every photo. The estimate is 10–20 MB for 100 photos, and there are about 10 automatic copies. Separate files would be smaller, but then a backup is no longer one file.

## 73. A photo is an ordinary image in the text (2026-12-29)

A photo is written as `![](photo:ID)`: on the first line for the cover, and at the start of a task for its tile. So it follows the text when a plan repeats, is copied from a template or is finished, without new columns in three tables. The emoji stays in the text and comes back when the photo is removed. The ID comes from the photo's bytes, so the same photo is saved once.

**Cost:** other apps can't show these images in an exported file. The app says that photos aren't in the file. Searching for "photo" also finds plans that have one.

## 74. Unused photos are removed at the start (2026-12-29)

Agreed with the owner. After each start, Dayflow deletes its copy of photos that no template, activity, repeat or history refers to. Photos chosen in the last day are kept, because the plan may not be saved yet. The gallery is never touched.

## 75. Android's own photo screen, and the camera (2026-12-29)

`expo-image-picker` opens Android's photo screen, which gives Dayflow only the chosen photo and needs no permission. Only "Take a photo" asks for the camera. The microphone permission of the package is blocked. `expo-image-manipulator` makes the smaller copy.

**Cost:** Android can close Dayflow while the camera is open. What wasn't saved in the editor is then lost.

## 76. The window stays open when the phone's text size changes (2026-12-29)

Found while testing photos. When the text size, bold text or display size changed, Android rebuilt Dayflow's window. Unsaved writing was lost, and the photo screen couldn't be opened until the app was started again, because Expo keeps it tied to the old window. `plugins/with-steady-window.js` makes Dayflow handle these changes itself. `Text` is drawn anew when the size changes, because it would otherwise be cut off.

**Cost:** React Native only notices the new text size when Dayflow is opened again. If it is changed from the quick settings while Dayflow is on the screen, words can be cut off until then.

## 77. A photo from a web link is downloaded once (2026-12-29)

Asked for by the owner. "Paste a link" downloads the picture and saves it like any other photo, so it works offline and is in backups. The other way was to keep the link and load the picture each time. It would then disappear when the website removes it, and the website would see every time the plan is opened.

Dayflow only connects when the user taps "Add photo", over HTTPS, without cookies and with nothing from the plan. It gives its name, because some websites refuse apps that don't. It stops after 30 seconds or 20 MB. The clipboard is read only after the user chose to paste.

**Cost:** the link has to be the picture's own, and some websites refuse downloads. The app explains both.

## 78. A free website makes the pictures of an AI's plan (2026-12-29)

Asked for by the owner, who expected the pictures after pasting an answer. Copying an answer copies only text, so no picture can come with it. Now the prompt asks the AI to describe each picture in a few words, and after the user saves, Dayflow has them made by Pollinations. It needs no account or key.

This changes decision 65: until now, Dayflow sent nothing. It sends only those words, over HTTPS and without cookies, never the plan, its title or its time. Nothing is sent for an answer that wasn't saved, or when "Pictures" is off. The switch says who gets the words. It is on at first, because the owner wants pictures without extra steps.

A picture has its ID before it is made, from its words. So the text of a plan never changes afterwards, a repeat needs nothing extra, and two plans with the same words share one picture.

Other ways that were tried or considered: free photo libraries had a good photo for only 3 of 10 items. One picture from the AI, cut into squares, needs the user to save and choose a file. Better picture services need an account and cost money.

**Cost:** one picture takes about 45 seconds, only common things look right, and each has a small logo. The website can change or stop.

## 79. Mini apps from an AI's answer (2026-12-29)

Asked for by the owner, who wants the interactive parts of ChatGPT's answers in Dayflow. ChatGPT has no export for them, and copying an answer loses them. So the prompt asks the AI to write a small web page, such as a servings calculator, and Dayflow runs it inside the plan. Until now, Dayflow never ran anything from an answer.

The other way was parts of our own, such as a timer on a step. They would be safer and look better, but each one has to be built, and the owner wants as much as possible.

**A mini app is locked in.** It gets nothing of the plan, and it can't go online. There are four locks, because the test on the phone showed that each one alone has gaps:

1. The page has a policy that forbids every address. It doesn't stop direct connections (WebRTC).
2. The native web view blocks the network. It doesn't stop those either, nor web sockets, so both are removed before any code runs.
3. The code runs in a sealed frame. Without it, code could take a direct connection from an empty frame that it made itself, where lock 2 comes too late. This happened in the first version.
4. No other page or window can open.

`react-native-webview` has no setting for lock 2, and lets a page through if Dayflow is busy for a moment. So `patches/react-native-webview.patch` changes it.

**It is saved in the plan's text,** as a code block named `html mini app: Title`. So Markdown is still the only saved format (13), and copies, repeats, files and backups need nothing extra. Only that name makes it run. Any other code stays code. While editing, a short line stands in its place.

It only adds to the plan. Ticks, progress, history and reminders come from the checklist, as before.

**Cost:** answers are longer, and so are cut off more often. How good a mini app is depends on the AI. At first, what the user did in one was forgotten when the plan was closed. Decision 80 changed that. Decision 81 has the parts that need the internet.

## 80. Mini apps remember what the user did (2026-12-29)

The owner approved this as the second step of mini apps: slider positions, ticks and typed text have to be there when the plan is opened again, and in backups.

**They are in a table of their own,** `mini_app_entries`, and not in the plan's text. Entries change many times a minute, while the text is the user's plan, which a tick doesn't change either. As the table is in the database, backups have it too. A Markdown file doesn't, just as before.

**Two ways of keeping.** Code can use `localStorage`, which the prompt now asks for. Dayflow gives it one that is saved. For code that doesn't, Dayflow saves the fields that the user changed, and fills them in again the next time, with the same events as typing. So mini apps from before this step remember too. What such code keeps only in itself, such as a count made with buttons, is still forgotten. Passwords and files are never kept.

**In a repeat, each date has its own entries.** A new date starts with those of the last date before it, so a weight or an amount goes on. Ticked boxes start empty. Code with its own storage has to do that itself, and the prompt says so. The other ways were one set for the whole repeat, where today's entries would change what a finished date shows, or an empty start each day, which loses a weight log.

**Entries belong to exactly this code.** If the user replaces a mini app with another version, it starts empty, because old entries could break it. They are deleted with their activity. The entries of a finished activity can still change, as the last tick finishes it by itself.

**The locks of decision 79 stay.** A mini app gets back only what it saved itself, never the entries of another one. Dayflow takes only texts, up to 50 KB for each mini app, and says so if something can't be saved.

## 81. Weather, maps, photos and currency in a plan (2026-12-29)

The last step of mini apps, approved by the owner: parts that need the internet, with a disconnected icon, "No internet" and "Try again" when there is none.

**Dayflow gets the data itself.** An AI's code still never goes online (79). The AI writes a line such as `🌐 weather: Chiang Mai`, and Dayflow draws its own card for it. The other way was to pass data to mini apps. Then code from outside could choose what is sent, and each one would have to handle being offline.

**The line is ordinary text.** So Markdown is still the only saved format (13), and the user can write, change or delete one. The globe makes it a card, so that a line like "map: …" in an older plan doesn't suddenly go online.

**What is sent:** only the words in that line, over HTTPS and without cookies, never the plan, its title or its time. As with every website, it also sees the phone's internet address. This changes decision 65 once more. Nothing is sent before the user saved the plan, nor for a file that is still being checked. A switch in "Plan with AI" leaves these lines out of new answers. A saved plan asks when it is opened.

| For      | Website           | Their rules that matter here                                                                            |
| -------- | ----------------- | ------------------------------------------------------------------------------------------------------- |
| Weather  | Open-Meteo        | **Free only while Dayflow isn't sold and has no adverts.** Under 10,000 requests a day. Has to be named |
| Currency | Frankfurter       | No limits for normal use, also for a commercial app                                                     |
| Photos   | Wikimedia Commons | The photographer and licence have to be shown. Its search is often busy, so Dayflow tries four times    |
| Map      | OpenStreetMap     | Made for light use. The app has to say who it is, show the source and keep pictures it has loaded       |
| Places   | Photon by Komoot  | "Be fair": no fixed limit. So each place is asked for only once and then kept on the phone              |

None needs an account or key. Two others were left out: OpenStreetMap's own place search has to be replaceable without an update of the app, which needs a server, and Openverse allows too few requests without an account.

**Cost:** a website can change or stop, and a place search can find the wrong place, so the card always says what it found. The map can't be moved, but opens in the phone's map app. Before Dayflow is sold, weather needs a paid plan, and the map and places need another provider.

Live sports, shares and shop prices aren't included. They have no free source that allows this.

## 82. The AI uses only what a plan needs (2026-12-29)

Asked for by the owner: the AI used everything the prompt offers, in every plan. It should use only what is needed to do the activity, and the rest only when asked.

- **The format has no pictures or mini app any more.** Assistants copy the format, so whatever is in it ends up in every answer.
- **Optional parts have their own list,** after one rule: only if the user asked for it, or if the activity is hard to do without it. If in doubt, leave it out. If the user asks for one, always add it.
- Each part says what it is for. Recipes used to always have pictures and nutrition. Now they have pictures only when asked, and nutrition when asked or for a goal such as gaining weight. Mini apps used to be asked for in cooking, exercise, study, money and travel, and now only when a list can't do the job.

The switches stay. They say what the AI may use, and this rule says when. A part that is switched off isn't in the prompt at all.

**Cost:** someone who likes pictures or a servings calculator in a recipe now has to ask for them, in a few words. The prompt for templates hasn't changed, because it already has one format for each kind of activity.

## 83. Every recipe has pictures, and titles may lose their mark (2026-12-29)

Asked for by the owner, who wants a picture of the finished dish and of each ingredient in every food recipe, without asking for them. This changes decision 82 for pictures in recipes only. Other activities have them only when asked, or to explain an exercise. The first rule of the optional parts names this exception, because it otherwise tells the AI to leave parts out. "Pictures" still turns them all off.

An answer that the owner copied had no "## " before its title, so Dayflow found nothing in it. Now a line with a date and a start right below it is a title too. This is only for an answer with the first line of the format, and only if no title has its mark, so text in a plan isn't taken for a new activity.

**Cost:** the free website makes one picture in about 45 seconds, and only while Dayflow is open. A recipe with 9 ingredients takes about 8 minutes. An activity still has at most 10, so a longer recipe has ingredients with only an emoji. A plan that lost all its marks also lost its headings and checkboxes, which Dayflow can't bring back.

## 84. A shorter "Plan with AI" (2026-12-29)

Agreed with the owner. The screen had three long explanations and then the whole prompt. Now pictures, online parts and mini apps share one card with a short line for each. One button opens how they work and what is sent to which website. The prompt shows its first four lines, and "Show all of it" opens the rest. It is the same text that is copied, so what the user can see is still exactly what the AI gets.

**Cost:** the names of the websites are one tap away. The button says that it has them.

## 85. A small time box on an activity (2026-12-29)

Agreed with the owner, to reach the steps sooner. The time, repeat and reminder were a line each, with a large button below. Now they are two short lines, and a tap on them changes the time or reminder. A changed template is one line with "Update", which still asks first. The other documents call that "Update from template".

**Cost:** it is less obvious that the time can be changed. An arrow at the end of the line shows it.

## 86. A new look: Flow Glow (2026-12-29)

Chosen by the owner from pictures of five looks. Today shows the day as a line with a mark at the time now. The first activity that isn't over is a large card with Start, and with its cover photo if it has one. Cards have no borders, the tab bar floats with the + button beside it, and a cover goes up to the edge of the phone.

Gradients and shadows are drawn by React Native, so there is no new package. The font is still the phone's own. The pictures had Google Sans, which would make the app larger.

**Cost:** React Native still calls its gradients experimental. Without them, the app would show plain colours. A card with a photo is taller, so about one activity less fits on Today. The names in the tab bar grow only a little with the phone's text size, because the bar can't grow.

## 87. Movement (2026-12-29)

The owner asked for more animation, and left the design open. The app now shows with movement which tab was chosen, what is going on right now, and that an activity has started or is completed. Reanimated was already in the app, so there is no new package.

**Cost:** The ring behind a started activity moves as long as Today is open, which uses a little battery. It rests on other screens.

## 88. Today shows one day (2026-12-29)

Chosen by the owner from pictures of three layouts. With plans for a whole year, the list of upcoming days never ended: it was hard to get back to today, "Done today" was far below, and the date was gone after scrolling. Now the page has one day, a strip with the week for the others, and the count of what is done at the top. The title and the strip stay visible.

This ends the open question about the upcoming list, which was there before Calendar was.

**Cost:** upcoming activities are no longer together in one list. Calendar's Week and Month show more days at once, and Routines has the next date of each repeat. The strip takes a part of the screen that rows had.

## 89. A new Calendar (2026-12-29)

Chosen by the owner from pictures of three layouts. Day fills each activity with its colour, Week has seven columns with all 24 hours, and Month has lines and the activities of the chosen day below. Covers are shown in all three. This replaces 35: the columns are still about 50 wide, but colours and icons now say most of it, and the whole week is visible at once.

**Cost:** in Week, a short activity shows only its icon, and its block is smaller than our touch target of 48. Day has the title of everything.

## 90. Activities of several days (2026-12-29)

Asked for by the owner. Until now an activity was always shorter than a day. Now it can end on any later day. One of a day or longer is a trip to the app: a bar above the other activities, which doesn't overlap them and isn't the next thing to do on Today. The database already had room for it, so nothing had to be converted.

A trip can't repeat. The dates of a repeat could then cover each other, and nearly every rule about them expects that they don't.

**Cost:** the app doesn't warn when something is planned during a trip. An earlier version of Dayflow can't read the time of a trip from an exported file, and asks for a new one.

## 91. Activities at the same time, and past midnight, on Today (2026-12-29)

Chosen by the owner from pictures of three layouts. Today didn't say that activities overlap, and other days only had a red "Overlaps" without the name of the other one. Now they are in one box, or on the card of the next activity. Each one in a box shares time with at least one other in it, so with three or more the title says "overlap" and not "same time".

An activity past midnight only had "(+1 day)". Now it says when it ends, and the page of the next day has it too.

**Cost:** an activity that takes most of the day, such as work, has all others of that day in its box or on its card, folded after the first ones. What was missed or already started isn't in a box, because Today has it in another place.

## 92. Ready-made templates with mini apps (2026-12-29)

Asked for by the owner: more templates, all with our interactive parts. The four plain examples became 22, and they can be added one by one at any time. Before, a button added all examples, and only to an empty Library. This replaces 14, but its reason stays: nothing is added by itself, so a deleted one doesn't come back.

Their mini apps are copied into the text of each template, and not built into the app. So everything that works for a mini app of an assistant also works here: entries are kept with the activity, and a template can be shared, exported and changed.

If the user still has one of the four plain examples with nothing changed, the button updates it instead of adding a second one with the same title. Plans keep their own copy (15).

**Cost:** a mistake in a mini app that is corrected later stays in templates that were already added. Each template is 5 to 9 KB instead of less than 1. The sound of a timer is only heard while its page is open.

## 93. One editor of parts, without Markdown signs (2026-12-29)

Asked for by the owner, who found a plan full of Markdown signs hard to change on a phone. A plan is now changed as the parts it is shown in: text, steps, ingredients, tables, photos, maps and mini apps. A part is tapped to change what is inside, and pulled to move it. This replaces 71, and for own activities also the one long text field of 39. The visual editor stays for the words inside a part. Templates keep their Markdown editor.

What is saved is still only Markdown (13), and so are the files. The parts are read from the text and written back to it. A part that wasn't touched keeps its exact characters, so opening and saving a plan changes nothing. What the app doesn't know, such as raw HTML, is kept and can be moved or deleted. "Edit as .md" shows the whole text for those who want it.

Time, repeat, reminder and category are on the same page. The text and the time are saved together, so a change to "this and later" is one new part of a repeat (41) and not two.

**Cost:** moving a part writes the empty lines around it again. While something is moved, every part is one line, so a long plan fits the screen but doesn't look like itself. Lists inside lists are kept, but only changed through ".md".

## 94. The size and side of a photo are in its title (2026-12-29)

A photo can stand between the words, at any size, with words beside it. This extends 73: the size is the title of the image, such as `![](photo:ID "50% left")`. Other apps ignore it and show the photo as usual, and there is no new place to save it. A photo without a size at the top is still the cover. Since decision 101, so is one with its full width.

**Cost:** an earlier version of Dayflow shows such a photo at its full width, with the words below it.

## 95. One small window for each thing about a plan (2026-12-29)

Asked for by the owner, who found one window with every choice about time too complicated. Time, Repeat and Reminder now each have a button and a small window of their own, and Event is turned on and off with one tap. This is so on every screen where a time is set.

The time asks three things: the day, when it starts and how long it takes. The start moves by 15 minutes, and a tap on it opens the clock. The end is worked out. A tap on the length shows it, for an exact end or a plan of several days. "Ends on" and "Move to" are gone. What is rarely needed in a repeat, such as every two weeks, every year and its end, is below "More".

An activity that repeats isn't an event unless the user says so, as before. The button for the repeat is always there, because a birthday is both.

A box below the buttons that explained what an event is was tried, and removed at the owner's wish. Only the effect on the star stays.

The way to set the day, start and length was replaced by decision 96.

**Cost:** moving a plan by half an hour takes two taps instead of one. Changing both the time and the repeat takes two windows.

## 96. A start and an end, each with a date and a time (2026-12-29)

Asked for by the owner, who couldn't set the exact time they wanted. The steps of 15 minutes were too coarse, and nothing showed that a tap on the time opened the clock.

The Time window now has two lines, Starts and Ends, each with a date and a time, and the length between them. A tap on a time opens two wheels below it, for the hour and the minute, or a field to type it. A tap on a date opens a month, with every day of the plan marked. Moving the start keeps the length. Changing the end changes only the length.

An end earlier than the start is on the next day, as before. A repeat is always shorter than a day, so its end has no date.

The wheels and the month are Dayflow's own, without a new package. Android's dialogs would cover the window, and show only one of the four at a time.

A window first draws itself out of sight and then slides up. Before, both happened at once, which dropped the first pictures of the movement. What is changed in it reaches the page when it closes, so the page isn't drawn again for each minute that rolls by.

**Cost:** there is no button for "tomorrow" or "longer" any more. Tomorrow takes two taps, on the date and on the day.

## 97. What comes next is first on Today (2026-12-29)

Asked for by the owner, who opens the app to see what comes next. Everything started and overdue was above it, without a limit: one evening, seven old activities stood before the next one. Chosen from a picture.

Now the next activity is on top, on its large card, with the next 3 below it and the others folded. When little is left, the first 3 of tomorrow follow. What is overdue or was started and left is one line with a number, and so are a trip, the next event and what is done. This changes the order from 88, and a trip is a bar only on other days. The line that marked the time now is gone, because nothing before now is in the list any more.

Something started stays on the card while the user is probably still doing it: until its planned end or, if it was started late, for as long as it takes and at least an hour.

"Skip all" is in the list of what isn't finished. It asks first, does all or nothing, and each one can be reopened from History.

**Cost:** what is overdue is easier to forget, because only a number is visible. A daily activity that was missed today can also be mistaken for the one of tomorrow, which is shown under "Tomorrow". The owner was offered rows for what was missed today, three at most, and kept the page as it is (2026-12-30). The photo of a trip isn't on today any more, only on its other days and in Calendar.

## 98. One question for a new activity, and an AI first (2026-12-29)

Asked for by the owner, who found New activity too complicated for someone new: six buttons, a red warning and an empty plan before anything was written. They suggested planning with AI as the first choice. Chosen from pictures.

New activity now asks one question, "What do you want to do?", which is also the title. The keyboard waits for a tap, so that the whole page is seen first. Below the time are three ways to begin: "Let AI plan it" on a large card, the Library, and a blank page. Once there is a title, the card becomes one line that gives that title, and a time the user chose, to the AI. Reminder, repeat, event, category, cover and "Edit as .md" are in "More". What the user sets there gets a button on the page. Edit activity keeps all its buttons, because there they say what the plan is.

The reminder follows the time until the user chooses one: 10 minutes before or, if that has passed, at the start. So there is no warning about a reminder that nobody chose.

"Start with a blank page" was "Write my own steps" until 2026-12-30, and added a list with its first step at once. The owner didn't want a part that they hadn't asked for. Now it only takes the ways to begin away and puts the cursor in the title, with "Add" and "Save" below.

"Plan with AI" is three steps: ask, get the answer, check. "Ask my AI" gives the question to an AI app through Android's list of apps. Decision 65 stays: Dayflow calls no AI, and the user sends the text and copies the answer. Copying the question is still there, for apps that take no text. "When?" adds one line to the prompt. Busy times stay off at first (decision 68), and "See what is sent" shows all of the text, exactly as it is given.

**Cost:** the reminder and repeat of a new activity take one tap more. Dayflow can't know whether the question was really sent, so the second step only assumes it, and has "Ask again".

## 99. Save is the large button while writing (2026-12-29)

Asked for by the owner: on Edit activity, "Add" and "Edit as .md" stood out more than Save, which was small text in a corner. Chosen from a picture.

Save is now at the bottom, large and green, with a quieter "Add" beside it. It is dim until there is something to save. Only undo is left in the header. When the small window of an item or a part closes, the part is left as well, so Save is back at once. While typing, or with a part selected by its handle, the tools of the part are there instead, until "Done".

New activity and Edit activity are the same page now. Below the title are the time, the reminder and what else is set, and "More" has the rest, also "Edit as .md". This changes the end of 98, where Edit activity kept all its buttons.

An activity of an AI's answer can be saved without a change, because it may be right as it is.

**Cost:** on Edit activity, a repeat, an event and a cover take one tap more to add. After changing an item, moving its list takes a tap on its handle first.

## 100. An alarm is a way to be reminded, with our own Android code (2026-12-29)

Asked for by the owner, who wanted a "hard reminder" like an alarm clock. Chosen from a picture, after a test alarm rang on the owner's phone.

An activity still has one reminder or none (decision 28). It can now be a notification or an alarm, chosen for each activity. An alarm plays the phone's own alarm sound at the alarm volume, so silent mode doesn't stop it, until the user taps Start, Snooze or Stop. Nobody answering ends it after three times of five minutes, so that a phone left at home doesn't ring all day. During a phone call it only vibrates.

No package was right: those we found are old, stop after a minute, or forget their alarms when the phone restarts. So `modules/dayflow-alarm` is Dayflow's first own Android code. It knows nothing about activities: the app gives it a title, a time and the words to show, and the reminder sync decides which alarms exist, as for notifications.

"Start" on an alarm asks for the phone's lock first, and starts the activity only after that. Stop doesn't change the activity.

**Cost:** three more permissions: to fill the screen, to keep ringing, and to do so as an alarm. Google Play gives the first by itself only to apps whose main purpose is alarms or calls, so check this before publishing. The words of an alarm show on the lock screen. The Android code has no automatic tests, so changes to it have to be tried on a phone.

## 101. A wide photo at the top is the cover (2026-12-30)

Chosen by the owner, who had added a photo above everything else, expected it on Today and didn't find it there. A cover and a photo between the words looked almost the same in the editor, but only a cover is shown on Today and in Calendar.

Now the first photo of a plan is its cover if nothing is above it, it has the full width and no words are beside it. This changes 94, where such a photo got "100%" as its size so that it wasn't the cover. Those that were saved like that are covers now too. In the editor it stays a part until the plan is saved or opened again, so it can still be moved right after it was added. A second wide photo below a cover stays a photo.

**Cost:** a wide photo at the top can't be anything but the cover. To keep it between the words, make it a little smaller or put something above it.

## 102. Sliding a row on Today completes or skips it (2026-12-30)

Asked for by the owner, and chosen from drawings that could be tried. Before, something as small as watering the plants had to be opened, started and completed. Of the actions in the drawings, the owner wanted only Done and Skip, and nothing to see until the row moves.

A row follows a slow finger. A fast swipe to the side changes the day, as in Calendar, also when it begins on a row or on the large card. In the first version every swipe moved the row, and the owner found that a fast one could finish or skip something by mistake. Changing the day is easy to take back, so that is the fast one. A row that had to be held first was built and tried too, but the owner preferred the speed.

Fast is 400 dp a second when the finger begins to move, or 900 later. Android tells too low a speed right after a slow start, so a row that covers most of its way in less than 0.2 seconds was swiped too. Once the row is bright, it keeps its promise at any speed.

The word appears in the space it leaves, and the row takes on a little of its green or yellow. From 110 dp on, it turns to the full colour in 0.2 seconds, the phone vibrates a little, and letting go counts. The words and the icon fade with it, because they need other colours there: the row is drawn twice while it moves. There is no second tap, so "Undo" stays for 6 seconds. It uses Reopen, which also lets a date of a repeat follow its repeat again.

- Done works without Start (`completeNow`). The activity then has no start time, and Reopen makes it planned again. On the activity's own screen, Complete still comes after Start.
- What is planned for tomorrow can only be skipped, so that nothing is done by mistake before its day.
- Not on the large card, which has its button, and not in Calendar, History or on other days of the Today tab.
- Scrolling comes first: a finger that moves up or down never slides a row.
- A row gets every movement to the side, so it passes the fast ones on to the page (`onFastSwipe`). The list of what isn't finished has no other day, so a fast swipe does nothing there. It has to be taken all the same, or it counts as a tap and opens the activity.
- Screen readers get Done and Skip as actions of the row.

**Cost:** nothing on the page shows that rows can be slid, and a swipe of a middle speed can do the other thing than was meant. So a short line says it until the first time, and the list of what isn't finished always does.

## 103. The calendar turns like pages (2026-12-30)

Asked for by the owner: a swipe in Day, Week and Month only faded to the next one. Now the page follows the finger with the next one right beside it, and goes on at the speed of the finger. The arrows, "Back to today" and a chosen date slide too, to the right for a later date. A date that is far away also comes in right beside the last one, without the days between them. Day, Week and Month lie in the order of their buttons.

The pages on both sides are drawn before they are needed, once nothing moves any more (`pages.ts` and `calendar-pager.tsx`). Each page reads its own activities, so turning doesn't draw the others again. A day that was just left keeps its place in the timeline.

Today still changes its day at the end of a swipe, because its rows can be slid as well (decision 102).

**Cost:** three pages are kept instead of one, and all of them are read again when an activity changes.

## 104. Library has everything, and every plan can be edited (2026-12-30)

Asked for by the owner: Library had only templates, and they wanted all of their plans there, with a way to see only what is scheduled or only events, and to copy, edit and delete from that page. They chose this look, with large buttons, from three drawings.

- Scheduled, Events and Repeats can have the same plan, because a birthday is all three. Splitting them would hide something from where the user looks for it.
- A repeat is one line: the date under way, the next one, or the last one if it wasn't done and no other is left. An event or a repeat that is over and wasn't ticked off is only under Scheduled, as "Not finished".
- Today, Calendar, Coming events and History stay. They are for a day or for looking back, and Library is for finding one thing.
- Copy keeps the text, the reminder and whether it is an event, but not the ticks, the repeat or what mini apps remember. A copy of an activity that follows a template follows it too.
- The + button of Library now writes a new activity, as on Today and Calendar. A new template is one tap further, on the page of the templates.

Before, a copy of a template could only be changed by "Update from template". An Edit button that works on some lines and not on others would be hard to understand, so now every activity that isn't finished can be edited. Once its text was changed, it is the user's own. Its description becomes the first words of the text, because the editor has no field for it.

**Cost:** an edited copy no longer gets updates of its template or counts for it, and there is no way back to following it. Editing "this and later" of a repeat does that for all of those dates. Library reads more when it opens.

## 105. Today names what is left of today, and counts only today (2026-12-30)

This changes 97, where the owner had chosen one line with a number. On the first day of real use, a plan that repeats every day was open for today and shown by name only for tomorrow. The owner completed the one of tomorrow, and then saw "That's all for today", "1 not finished" and "1 of 2 done". Chosen from a picture.

- What isn't finished of today is a row with its name, above Tomorrow. At most 3, so what comes next stays first and the page short. Earlier days stay one line.
- "1 of 2 done" counts plans by the day they belong to, not by the day they were completed. A plan belongs to the day it starts, a trip to the day it ends, and something without a plan to the day it was done.
- What was completed early stays under Tomorrow, after what is left. Otherwise it would seem lost.

**Cost:** the page is longer on days when something was missed. Finishing something old is no longer counted, although the list of what was done today still has it.

## 106. A plan can't be started before its day (2026-12-30)

Asked for by the owner, on the first day of real use. A plan of tomorrow that was started was on the large card of Today, and nothing there said that it was for tomorrow. Completing it looked as if finishing today's had finished tomorrow's too. Tests of every way to complete a date of a repeat show that it never changes another date.

The first idea was to name the day on the card, and to ask "Start which day?". The owner found it simpler that nothing of another day can be started, and chose that from a picture.

- The large card is only for what is of today, or goes on from the evening before. One of tomorrow that was started stays under Tomorrow, as "In progress".
- On its own page, an activity of a later day has "You can start it tomorrow" instead of Start. Skip stays.
- What is left of earlier days can still be started and completed.
- "Undo start" is new. Reopen only takes back Complete and Skip, so nothing could take back Start, and a started activity has no reminder. A date of a repeat follows its repeat again afterwards.

**Cost:** to do something early, its time has to be moved first. A few minutes before midnight, a plan of just after it can only be started from its alarm.

## 107. An edit of a repeat is for all dates to come (2026-12-30)

Asked for by the owner. "Change which dates?" came before every edit of a repeat, and almost always had the same answer. The first idea was to open the editor at once with a switch, "Only this day". The owner wanted nothing to choose, so there is no switch either.

- Edit and Time open at once. What is saved is for every date to come, whichever of them was opened.
- It is also for the opened one if that was the latest to begin, so changing what is on Today changes what is on Today. If its new time is already over, it keeps its old time and only the later ones move, because it would be gone otherwise.
- The new text of one that was started is for the dates to come as well, with nothing ticked. Unless its text was already different.
- Earlier dates still never change (41). One that was missed is edited by itself, and so is one that was changed separately before.
- Deleting still asks, because it can't be undone.

**Cost:** one date of a repeat can no longer get another time or text by itself. For that, the user copies it to a time of its own and skips the one of the repeat. A small note written in today's plan is in all later ones too.

## 108. A summary of time and calories, worked out from what was done (2026-12-30)

Asked for by the owner: a page that adds up each plan, such as the calories of their food or the time spent reading. Chosen from drawings, with a circle as the first thing on it. They then asked for the look of the other pages, so it has the light of the tabs, their badges and the bright card of Today.

- It is the first page behind the clock button of Today, beside History and Routines. A week or a month at a time.
- The circle has a part for each category, because 15 plans would be too thin to read or tap. A tap opens the plans of a category, and a tap on a plan opens its graphs. Calories have a graph of their own: they can't be in one circle with hours.
- **Nothing is saved.** All of it comes from the activities, so what was done before is counted too, and there is nothing to fill in.
- **Time** is from Start to Complete. The planned time counts instead if there was no Start, if Complete came within a minute of it, or if it took more than twice as long as planned, because then Complete was probably forgotten.
- **Calories** are those of one serving, from the first nutrition table of a plan that was completed. The number for a day is the average of the days that have any.
- **A plan belongs to its planned day,** as on Today (105), also if it was completed later. "31 of 35 done" has the skipped ones and those of earlier days that weren't done. What can still be done isn't counted yet.
- The same title in the same category is one plan, whether it repeats or was copied. A trip isn't counted, because it has plans of its own.
- "Plan with AI" now asks for nutrition in everything to eat or drink. This changes 82 for food, as 83 did for pictures. The first rule of the optional parts names both.

React Native can't draw a part of a circle, so `react-native-svg` is new. It only draws, and is the version that Expo gives for this SDK.

**Cost:** calories are an estimate of the AI, and someone who eats two servings or half of one isn't counted right. A plan with several meals counts only its first table. Food plans from before have no calories unless they have the table, and the page says how many. A plan that gets a new title becomes a second one in the graphs.

## 109. Family & friends and Fun as categories (2026-12-30)

The owner asked whether categories should be added or removed, and chose these two from a drawing. Time with people and free time were hidden in Personal and Other, so the circle of the summary (108) couldn't show them. None was removed: plans use all of them, and those that look alike, such as Cooking and Meals or Study and Reading, answer different questions there.

- A migration adds two rows and moves Household and Other to the end. No plan changes its category.
- The ID `family-friends` has both words, because an AI sees only the ID.
- The colours were searched for by calculation: easy to tell from the other ten, and with enough contrast in both themes. Someone who sees red and green alike can still mix up some, so a category always has its icon and name too.
- The ready-made "Party at home" is now in Family & friends instead of Other. One that was already added stays where it is. Fun and Other have no ready-made template.

**Cost:** 12 to choose from instead of 10. What was finished before can't be moved to the new ones, because finished activities never change.

## 110. The summary moves (2026-12-30)

Asked for by the owner. The circle opens like a fan from the top while its number counts up, the rows rise into place, and the bars grow from the ground. In another week or month the parts of the circle move to their new places, because that shows what became more or less. They wait until the page has slid in, and the card of calories until it can be seen, or the movement would be over before anyone looks. All of it takes about a second and stays still if the phone removes animations.

**Cost:** the number in the middle isn't right for the first moment. Screen readers get the right one at once.

## 111. Several categories for one activity (2026-12-30)

Asked for by the owner, and approved from a drawing. "Cook with mom" is both Cooking and Family & friends.

- **The first one is the main one.** It gives the activity its icon and colour everywhere, so the calendar and the lists stay calm. The others are small badges and have their names on the page. Taking the first one away makes the next one the main one.
- **The circle shares the time.** 30 minutes in two categories count as 15 and 15, in whole minutes that are always 30 together. Counting all of it in each would make more hours than there were, and counting it only in the main one would hide the time with family again (109). An opened category shows the share, how long it was in all, and the other categories. The page of a plan has all of its time.
- Calories are shared in the same way. How many times something was done isn't: it counts in each category.
- "Other" never stands beside another category, because it only means that none fits. Choosing one replaces it.
- An AI may give several, but only if something clearly belongs to more than one.
- The others are one text in the same row, and not a table. An unchanged date of a repeat and an unchanged template are found by comparing the columns, and a table would need its own rows for repeats, copies and templates.

**Cost:** a share is only a guess, because nobody knows how much of an evening was cooking and how much was family. An older Dayflow that reads a file with several categories puts it in Other and says so.
