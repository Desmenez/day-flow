# Roadmap

| Milestone | Scope                                                                         | Status |
| --------- | ----------------------------------------------------------------------------- | ------ |
| M0        | Project foundation                                                            | Done   |
| M1        | Activity Library: template CRUD, editor, Markdown preview, samples, AI prompt | Done   |
| M2        | Activity execution: checklists, occurrences, completion and skip              | Done   |
| M3        | Today and scheduling                                                          | Done   |
| After M3  | Simple one-time reminders, the last part of the MVP                           | Done   |
| M4        | Calendar: day, week, month, conflicts, rescheduling                           | Done   |
| After M4  | Activities written without a template                                         | Done   |
| M5        | Repeating reminders and recurrence                                            | Done   |
| M6        | Markdown import and export, ZIP, Share Sheet                                  | Done   |
| M7        | Routines and history                                                          | Done   |
| M8        | Automatic backup and restore. Sync was left out (decision 56)                 | Done   |
| M9        | Plan with any AI by copy and paste (decision 65)                              | Done   |
| After M9  | Richer plans: descriptions, nutrition and explained steps on cards            | Done   |
| After M9  | The user's own photos in plans                                                | Done   |
| After M9  | Pictures in the plans of an AI (decision 78)                                  | Done   |
| After M9  | Mini apps that work offline (decision 79)                                     | Done   |
| After M9  | Mini apps remember what the user did (decision 80)                            | Done   |
| After M9  | Weather, maps, photos and currency in a plan (decision 81)                    | Done   |
| After M9  | Editor of parts, without Markdown signs (decision 93)                         | Trying |
| After M9  | Summary of time and calories, with graphs (decision 108)                      | Trying |
| After M9  | Family & friends and Fun, and a summary that moves (decisions 109 and 110)    | Trying |
| After M9  | Several categories for one plan (decision 111)                                | Trying |

## Editor of parts (2026-12-29)

Asked for by the owner: change a plan on the phone without Markdown signs (decisions 93 and 94). This is step 1 of the plan. Step 2, graphs and diagrams, and step 3, the same editor in the Library, aren't approved yet.

- New activity, Edit activity and one activity of an AI's answer use the same page: title, cover, time, repeat, reminder, category, and the parts of the plan
- Parts are moved by pulling them or with buttons, and so are the rows in a card
- A photo can have any size, stand left, in the middle or right, and have words beside it
- Everything the app can show can be added: words, lists, nutrition, tables, photos, maps, weather, currency and 12 tools
- Undo, and "Edit as .md"
- No change to the database, and no new package

Checked on the computer: every answer of an AI and every ready-made template that the tests have is read and written back without a change, and the page was used by a test for each part.

Checked on the phone, in Dayflow Test: adding parts, typing with formatting, pulling parts and rows, a table, a photo (added, made smaller at its corner, put on the left, words beside it), the .md text and back, time, repeat and reminder, saving, opening again, and "This and later" of a repeat, which left the date before it as it was. The editor, the Add menu and the time window were seen in Thai in the light look, also with text at 1.5 times the size.

The phone showed what the tests on the computer couldn't, and all of it was corrected: the cursor jumped into another field after "Done", the keyboard came back for the title, "Add" closed the app after a text field was gone, a line was hidden above the keyboard, a new row wasn't seen, "Words beside it" did nothing if the words were above the photo, the words beside a photo began with a space, the handle wasn't at the corner of a photo next to many words, and looking at a photo counted as a change.

Not tried on the phone: every one of the tools and online parts, an activity of an AI's answer, and a photo from the camera.

### Setting a time made simpler

Asked for by the owner after trying the editor (decision 95), and in the same trial.

- A button and a small window each for Time, Repeat and Reminder. Event is one tap.
- The time is a start and an end, each with a date and a time, to the minute (decision 96). At first it was a day, a start and a length, with steps of 15 minutes, which the owner found not exact enough.
- The windows first draw themselves out of sight and then slide up, because the owner saw them lag.
- Event fills its star with a small effect. A box that explained events was tried and removed: the owner found it rough.
- The same on the screens for planning from the Library, changing a time, importing a file and an activity of an AI's answer
- No change to the database, and no new package

The start and end with their wheels and month, and the new way the windows slide up, are installed in Dayflow Test but weren't tried on the phone: the owner tests them. A test on the computer used them.

Checked on the phone before that, in Dayflow Test: a new activity with each of the windows, an event that repeats every year, saved, the effect of Event frame by frame, and planning from the Library. The new activity was also seen in Thai.

Not tried on the phone: a plan of several days in the new window, changing the time of a saved repeat, importing a file, an activity of an AI's answer, larger text and the light look. A test on the computer used the time screen, also for a repeat.

## What comes next is first on Today (2026-12-29)

Asked for by the owner, and in the same trial as the editor (decision 97). The next activity is on top, the next 3 below it, and tomorrow when little is left. Overdue ones, trips, the next event and what is done are a line each. "Skip all" clears what isn't finished, after a question. No change to the database, and no new package.

Checked on the computer: a test opened the page on an empty day, with something started, in the evening with four not finished and a trip, and with nine plans, and tapped through it. Not tried on the phone: the owner tests it.

## A simpler New activity, with an AI first (2026-12-29)

Asked for by the owner, and in the same trial as the editor (decision 98). New activity asks one question and has three ways to begin, with an AI first. The rest is in "More". "Plan with AI" is three steps, and "Ask my AI" opens Android's list of apps with the question. No change to the database, and no new package.

Checked on the computer: a test used both pages, from the question to a saved answer. Not tried on the phone: the owner tests it. It isn't known yet which AI apps put the question in their message box.

## Save as the large button (2026-12-29)

Asked for by the owner, and in the same trial as the editor (decision 99). Save is at the bottom of New activity and Edit activity, with a quieter "Add" beside it, and "Edit as .md" is in "More". No change to the database, and no new package.

Checked on the computer: a test used the page for a new activity, an existing one, one date of a repeat, one whose time can't change, and one of an AI's answer. Not tried on the phone: the owner tests it.

## Copy as .md (2026-12-29)

Asked for by the owner. The window of the share button of an activity and a template has "Copy as .md", in the place of "Save to this phone", which the owner didn't need. It copies exactly what the file has, with the details at the top, so it can be imported again. ZIP files and backups can't be copied, so they keep "Save to this phone".

Checked on the computer. Not tried on the phone: the owner tests it.

## Alarms (2026-12-29)

A reminder can be an alarm that rings until the user answers it. Asked for by the owner, and chosen from a picture. See decision 100.

- The Reminder window asks "How?": Notification or Alarm
- The first alarm opens a page with what the phone has to allow, and "Try it: ring in 10 seconds". Later it is in Settings, as "Set up alarms"
- An alarm fills the screen, also over the lock screen, with Start, Snooze and Stop. While the phone is used, it is a bar at the top
- Without an answer it rings for 5 minutes and tries again after 5, three times at most. Then a notification says that it was missed
- Alarms are set again after a restart of the phone
- An activity's .md file and backups keep the choice. Plan with AI always gives notifications

| Check                                               | Result                                                                      |
| --------------------------------------------------- | --------------------------------------------------------------------------- |
| Type checking, linting and tests                    | Passed                                                                      |
| A first test alarm rings and fills the screen       | Passed on the phone: the owner heard it, and Android's log shows the screen |
| An alarm of an activity rings, and Start starts it  | Passed on the phone, tried by the owner                                     |
| Snooze, ringing again, two at once                  | Not tried on the phone                                                      |
| After a restart, or a night without opening Dayflow | Not tried on the phone                                                      |

After a restart, alarms are set again only once the phone has been unlocked.

The owner then asked for the installed app to be updated, now version code 23. It has everything of the `feat/block-editor` branch: the editor of parts, the windows for time, repeat and reminder, the new Today and New activity pages, and alarms. It opened without errors. Alarms were not tried there yet.

## Several categories for one plan (2026-12-30)

Asked for by the owner, and approved from a drawing (decision 111). A migration adds one column to activities, repeats and templates, and no plan changes its category. No new package.

- As many as wanted, with numbers: the first one is the main one
- Small badges on the lists and on the next activity, and all the names on the page of a plan
- The category filters find a plan under each of them, and Summary shares its time
- Exported files, "Plan with AI" and templates can have several

Checked on the phone, in Dayflow Test: the update with all that was there, choosing and taking away, the chip with "+1", Today, the page of a plan, History, Done and Scheduled, the filter in Scheduled by a second category, and 30 minutes shared by three. Most of it was in English and the dark theme. Today and the page were also seen in Thai and the light theme.

Not tried on the phone: a real answer of an AI, a repeat, a template and a file with several categories, more than three badges, large text and a screen reader. The tests on the computer cover repeats, templates and files.

The owner then asked for the installed app to be updated, now version code 29. It kept all its alarms, and the owner opened it and said that their plans look right.

## Two more categories, and a summary that moves (2026-12-30)

Asked for by the owner (decisions 109 and 110). The database gets two rows, Family & friends and Fun. No new package beyond `react-native-svg` of the summary.

Tried on the phone in Dayflow Test, from recordings looked at frame by frame: the circle, its number, the rows, the bars of a plan in a week and a month, and the card of calories after scrolling to it. Both categories were given to an activity made for this, one of them by editing it, and were in the circle in the dark theme in English and the light theme in Thai. Those activities were deleted again. Dayflow Test kept its 2,608 finished activities through the change of the database.

Found and fixed there: the movement was over before the page had slid in, the bars pushed what is below them, long times in Thai touched the circle, and after the circle had moved, `react-native-svg` no longer noticed taps on it. The tapped part is now worked out from the place of the finger.

Not tried: a phone that removes animations, a real AI choosing the new categories, large text and a screen reader.

The owner then asked for the installed app to be updated, now version code 28, with the summary below. It kept its data and its alarms and opened without errors. Its summary showed the owner's own plan, with its calories.

## Summary of time and calories (2026-12-30)

Asked for by the owner, who chose it from drawings (decision 108). No change to the database. One new package, `react-native-svg`, so the native app has to be built again. "Plan with AI" now asks for calories in all food.

Tried on the phone in Dayflow Test, which has 2,608 finished activities: a week and a month, the circle in the dark and light theme and in English and Thai, opening a category by its part and by its line, the page of a plan in a week and in a month, 50 months back to an empty one, and the card of calories with one meal that was made for this and deleted again. It was completed right after Start and counted its planned 30 minutes. The arrows first moved with the length of the month's name, so quick taps missed them. Now they stay in place.

Not tried: an answer of a real AI to the new prompt, calories on several days, large text, a screen reader, and a phone with a narrow screen.

## Edit a repeat without a question (2026-12-30)

Asked for by the owner (decision 107). No change to the database, and no new package.

Tried on the phone in Dayflow Test, in English and the dark theme, with a plan for every day: editing the title from a date two days ahead changed today's too, editing one that was started changed the later ones and "Undo start" still worked after it, and a time that was over for today moved only the later dates. The Time page and Edit in the Library opened at once, and Delete still asked. Not tried: a copy of a template, Thai, the light theme, large text and a screen reader.

The owner then asked for the installed app to be updated, now version code 27. It kept its data and opened without errors. Edit was opened there and closed without saving.

## No Start before the day of a plan (2026-12-30)

Asked for by the owner, who thought that completing today's plan also completed tomorrow's (decision 106). It didn't, but the page showed it so. No change to the database, and no new package.

Tried on the phone in Dayflow Test, in English and the dark theme, with a plan for every day whose date of tomorrow had been started in the version before: the large card had the one of today, tomorrow's could be undone and then had no Start, and Friday's named its day. "Undo start" asked first when a step was ticked, and cleared it. In Thai, only the page of a started activity was looked at. Not tried: an alarm around midnight, the light theme, large text and a screen reader.

The owner then asked for the installed app to be updated, now version code 26. It kept its data and opened without errors. The plan of tomorrow that had been started moved from the large card to Tomorrow, as "In progress". Only Today was looked at there.

## What is left of today, by name (2026-12-30)

Asked for by the owner, who took the plan of tomorrow for the one of today (decision 105). No change to the database, and no new package. Tried on the phone in Dayflow Test, in English and the dark theme: the names below what comes later, "Show 3 more", the list of earlier days, and sliding one to Done with Undo, which changed the count and back.

The owner then asked for the installed app to be updated, now version code 25. It kept its data and opened without errors, and showed the mix-up of that morning as it was meant: the plan of today by name, the one of tomorrow as "Done early", and "0 of 1 done". Not tried: Thai, the light theme, large text, a screen reader, and "Skip all" since it moved to its own file.

## Library with everything (2026-12-30)

Asked for by the owner, who chose large buttons from three drawings (decision 104). Library now has every plan, template and finished activity, with a menu for each one: edit, time, copy, delete, save as template and share. Every activity that isn't finished can be edited, also a copy of a template. No change to the database, and no new package.

Tried on the phone in Dayflow Test, in English and the dark theme: every page, the menu for a plan, a template and something done, copying, deleting, the question about the dates of a repeat, the search of the Library, the filter being opened, "Save as template", and saving an edited copy of a template. Not tried there: the search inside a group, choosing a category, Thai, the light theme, large text and a screen reader. In the installed app since version code 24.

The owner asked for the installed app to be updated, now version code 24. It kept its data and opened without errors. Only Today and the main page of Library were looked at there.

## Sliding a row on Today (2026-12-30)

Asked for by the owner: to the right for Done, to the left for Skip, with Undo (decision 102). No change to the database, and no new package.

Tried on the phone in Dayflow Test, in English and the dark theme: both directions, letting go early, Undo, a row in a box of the same time, the list of what isn't finished, and scrolling that begins on a row. The owner then asked for the colour to change softly instead of at once, which was seen on the phone in both directions. This showed that rows became 4 dp lower when they were measured again, which is corrected. Not tried there: Thai, the light theme, large text, a screen reader, the rows of tomorrow, and one that passes midnight.

Then the owner asked for a row to be held first, and for a fast swipe to change the day. Tried on the phone in the same way: a fast swipe on a row, on the large card and between them, one on the week strip, holding and letting go, holding and sliding, Skip with Undo, a tap, scrolling, and the swipe in Calendar, which now has the same code. This showed that a fast swipe in the list of what isn't finished opened the activity, which is corrected.

After trying it, the owner wanted the speed to decide instead of holding: a slow finger slides the row, a fast one changes the day. On the phone, two fast speeds on a row changed the day. A swipe that began slowly and became fast skipped the activity, so the time it takes counts now too. That correction, and slow slides since the change, weren't tried on the phone, because the owner tries them.

In the installed app since version code 24.

## A blank page for a new activity (2026-12-30)

Asked for by the owner: "Write my own steps" is now "Start with a blank page" and adds nothing by itself (decision 98). No change to the database, and no new package. In the installed app since version code 24.

## Pages that slide in Calendar (2026-12-30)

Asked for by the owner (decision 103). No change to the database, and no new package. Tried on the phone in Dayflow Test, in English and the dark theme: slow and fast swipes in all three views, two quick ones, the arrows, "Back to today", changing the view, the strip of the days and scrolling. Between 5 and 7 in 100 frames came late. Not tried there: Thai, the light theme, large text, and a phone that is set to remove animations. In the installed app since version code 24.

## Bugs found in version code 23 (2026-12-30)

Looked for by reading the new code and trying it with tests. Each bug below was seen in a test before it was corrected, except the one about several days, which was read in the code. No change to the database, and no new package.

- Opening a step or an ingredient and closing it rewrote its list, because its text field tells its text when it appears: empty lines between rows were lost, and steps numbered 1, 2, 3 all became 1. Now nothing changes unless the user changes something
- Changing one row did the same to the other rows. They now keep their numbers and the space between them, and what is inside a row stays inside it
- A reminder that came while Dayflow was setting reminders was taken away at once. An alarm would have stopped ringing
- "Let AI plan it" with a time of several days told the AI only the first day

The owner then found that a photo at the top of a plan wasn't on Today. A wide one there is now the cover (decision 101). Seen on the phone, in Dayflow Test, with the owner's own photo. Adding a new one and saving it wasn't tried there.

Not changed: with one activity today that was missed, Today shows the same activity of tomorrow under "Tomorrow", and today's only as "1 not finished". Calendar opens the one of today, so the two look different. The owner saw a drawing with rows for what was missed today, and chose to keep the page as it is (decision 97).

Checked on the computer, and installed in Dayflow Test. Not tried on the phone yet. In the installed app since version code 24.

## A small time box on an activity (2026-12-29)

The second of the general UI improvements. The time, repeat and reminder are two short lines, and a tap on them changes the time or reminder. A changed template is one line (decision 85). Checked on the phone in Thai and English, and in Thai with text at 1.5 times the size: a planned, an overdue and a repeating activity, one with notifications off, and one with a changed template. Not seen on the phone: a date changed separately from its repeat.

In the installed app since version code 19.

## Shorter "Plan with AI" (2026-12-29)

The first of the general UI improvements. Pictures, online parts and mini apps are on one card with a short line each, and the prompt is folded (decision 84). Checked on the phone in Thai and English, and in Thai with text at 1.5 times the size.

The words on a button now have its full width. In Thai, "คัดลอกพรอมต์" was reported as cut off. This couldn't be repeated in the version before, after a new start, a change of language or a change of text size, so the cause isn't known. After copying wasn't tried.

In the installed app since version code 18.

## Pictures in every recipe (2026-12-29)

Asked for by the owner. The prompt now always asks for a picture of the finished dish and of each ingredient in a food recipe (decision 83). An answer whose titles lost their "## " when it was copied can be read too. The owner saw the pictures arrive on the phone. In the installed app since version code 17.

## Prompt that uses only what is needed (2026-12-29)

Asked for by the owner, because the AI used every part in every plan. Pictures, live data, mini apps, nutrition and tips are now optional parts, only where the activity needs them or when asked (decision 82). Tried with five answers of an AI that got only the prompt. The app read all of them.

The owner then asked for the installed app to be updated, now version code 16.

## Online parts report (2026-12-29)

The last of the three steps for mini apps. Version 15 of the installed app has all three steps. Its plans were still there after the update.

### Implemented

- Lines such as `🌐 weather: Chiang Mai` in a plan are shown as cards: the weather on the day of the plan, an exchange rate with a calculator, a map and photos (decision 81)
- "No internet" with a disconnected icon and "Try again". A map that was opened before is shown without internet too
- A switch in "Plan with AI", on at first. The prompt asks for these lines only where they help
- Nothing is loaded before the plan is saved
- A new package, `expo-network`, to know when there is internet. No change to the database

### Checked

- An AI that got only the prompt used the lines as asked, for a day trip with a visitor from Japan
- On the phone, in English and Thai: all four cards, a place that doesn't exist, no internet for this app only, "Try again", and the text in the edit screen
- A mini app in the same plan that tried to go online was blocked

### Known limitations

- Weather is free only while Dayflow isn't sold and has no adverts
- That the cards load by themselves when the phone is back online wasn't tested on the phone, because its connection was never turned off. "Try again" was
- The place search can find the wrong place. The card shows the name and area it found
- Rates are from the last working day, not live
- No sports, shares or shop prices

## Mini apps that remember, report (2026-12-29)

Step 2 of three.

### Implemented

- Slider positions, typed text and ticks are there again when the plan is opened, also for mini apps from before this step
- Code that saves for itself gets a `localStorage` that is kept, and the prompt asks for that
- The one in the plan and the one on the full screen share what was done
- In a repeat, each date has its own. A new date starts with the amounts of the last one, and nothing ticked
- Backups have it. It is deleted with the activity
- A short message if something can't be saved

Migration `0008_add_mini_app_entries` adds a table. New code is in `mini-app-entries.ts`, `entries.ts` and `entry-store.ts`. `jsdom` is new, for tests only: they run the real page. Decision 80 is in [DECISIONS.md](DECISIONS.md).

### Results

| Check                                                             | Result                                           |
| ----------------------------------------------------------------- | ------------------------------------------------ |
| Fields, ticks and `localStorage` come back                        | Passed in tests and in a browser on the computer |
| Repeats, deleting, making an activity repeat, stopping a repeat   | Passed in tests                                  |
| A copy of the database has the entries                            | Passed in tests                                  |
| Type check, lint, format, tests                                   | Passed                                           |
| On the phone: reopen, full screen, repeat, the 15 ways to get out | Not tried: the owner chose to skip it            |
| Update on the phone                                               | It opens, and the plans are still there          |

### Known limitations

- What a mini app keeps only in its own code, such as a count made with buttons, is forgotten unless it saves that itself.
- A new version of a mini app starts empty.
- The last half second can be lost if the plan is closed right after a change.
- Markdown files don't have the entries. Backups do.

### Next

Step 3, parts that need the internet (decision 81).

## Mini apps report (2026-12-29)

Asked for by the owner, who wants the interactive parts of ChatGPT's answers in Dayflow. This is step 1 of three.

### Implemented

- A "Mini apps" switch in "Plan with AI". The prompt then asks for a small web page where it helps, such as a servings calculator or a timer
- The mini app is shown in the plan, as tall as its content, with a full-screen button. It can be tried before saving
- It follows the light and dark colours, also while it runs
- It is locked in: no internet, no other pages, nothing of the plan
- If its code has a mistake, a short message says so and the rest of the plan still works
- While editing, a short line stands in place of the code

There is no database change. The new package is `react-native-webview`, with a patch. New code is in `src/features/mini-apps`, `mini-app.ts`, `plan-scroll-view.tsx` and `take-mini-apps.ts`. Decision 79 is in [DECISIONS.md](DECISIONS.md).

### Results

| Check                                                        | Result                                                            |
| ------------------------------------------------------------ | ----------------------------------------------------------------- |
| Answers of two AIs (Claude Sonnet in English, Haiku in Thai) | Every mini app was read. Three of the four were used on the phone |
| A plan from ChatGPT, made by the owner                       | Its mini app looks right in Preview                               |
| A mini app that tries 15 ways to get out                     | All stopped on the phone. In an ordinary browser, most got out    |
| Links, a form, a phone link and a link to another app        | They do nothing                                                   |
| A mini app with a mistake                                    | The message is shown, in English and Thai                         |
| Try, save, open from Today, full screen, go back             | Passed on the phone                                               |
| Type in a field at the bottom                                | It moves above the keyboard, in Preview                           |
| Type check, lint, format, tests                              | Passed                                                            |

### Problems found on the phone and fixed

- A direct connection got out through an empty frame, so the code now runs in a sealed one.
- The plan jumped at the first touch of a mini app, and the next taps missed.
- A tap on a link left an error page in place of the mini app.

### Known limitations

- What the user does in a mini app is forgotten when the plan is closed, and full screen starts it anew. (Step 2 changed that.)
- A timer stops when the plan is closed, and doesn't remind.
- Parts that need the internet, such as weather or a map, are step 3.
- Backups, repeats and text at 150% weren't tried on the phone with a mini app.
- The patch is for Android only.

### Next

Step 2, which the owner approved.

## Pictures from an AI's plan (2026-12-29)

Asked for by the owner: copy the prompt, paste the answer, and see pictures on the tasks. Tried in Dayflow Test. The owner then asked to stop testing and update the installed app, now version code 14.

- The prompt asks the AI to describe a cover and a picture for each ingredient, item or exercise
- After saving, Dayflow has them made one by one. The emoji is shown until then
- "Pictures" on the writing screen and in the template editor turns this off
- A picture can be changed or removed in Preview, like any photo

### Results

| Check                                               | Result                                         |
| --------------------------------------------------- | ---------------------------------------------- |
| Real answers of two AIs (Claude Haiku and Sonnet)   | Every picture got its place                    |
| Paste, check, save                                  | Passed on the phone. The cover came in seconds |
| Pictures arrive while the plan is open              | Passed. Eight of the ten were looked at        |
| Dayflow closed and opened again                     | It went on with the next picture               |
| Edit a plan with waiting pictures, and take one out | Passed on the phone                            |
| Type check, lint, format, tests                     | Passed                                         |

### Known limitations

- The new template prompt, an answer from ChatGPT, turning "Pictures" off and having no internet weren't tried on the phone.
- One picture takes about 45 seconds, and only while Dayflow is open. A shake with 8 takes about 6 minutes.
- Common food looks good. Unusual items, such as creatine, can look wrong.
- The pictures have the website's small logo.
- The website can change its limits or stop. The emojis then stay.

## Photos report (2026-12-29)

Asked for by the owner after the richer plans. Tested in Dayflow Test. The owner then asked for the installed app to be updated, now version code 12. It kept its data and opened without errors.

"Paste a link" (decision 77) was added after that, in version code 13. The owner chose to have it installed without trying it on the phone first. Its automatic tests passed.

### Implemented

- A cover photo above the title, and photos in place of the emoji of an ingredient or step
- They are added, changed and removed in Preview, from the gallery or the camera, in activities and templates
- A repeating plan shows its photos on the later dates too. Finished dates don't change
- Dayflow keeps its own smaller copy in the database, without the place, so a backup is still one file
- Copies that nothing uses are removed after a day
- Preview is now there for every activity the user writes
- Changing the phone's text or display size no longer loses unsaved writing (decision 76)

One migration adds the `photos` table. New packages are `expo-image-picker` and `expo-image-manipulator`. New code is in `src/features/photos`, `photo-text.ts` and `photo-repository.ts`. Decisions 72–77 are in [DECISIONS.md](DECISIONS.md).

### Results

| Check                                                      | Result                                                     |
| ---------------------------------------------------------- | ---------------------------------------------------------- |
| Cover: add, change, remove. Task photo: add, remove        | Passed on the phone                                        |
| A sideways photo                                           | Shown the right way up                                     |
| What is saved                                              | WebP of the planned sizes, without place or camera details |
| Later dates of a repeat, a template, a simple checklist    | Passed on the phone                                        |
| Backup saved, plan deleted, cache cleared, backup restored | Everything came back, with photos                          |
| Light and dark, text at 150%                               | Passed on the phone                                        |
| Camera refused                                             | Explained, and nothing is lost                             |
| Type check, lint, format, tests                            | Passed                                                     |

### Known limitations

- Taking a photo with the camera wasn't tried, only the question for permission.
- "Paste a link" wasn't tried on a phone.
- Tested with drawn pictures. The size of backups with real photos is an estimate (decision 72).
- Removing unused copies is tested automatically, not on the phone, because it takes a day.
- Photos aren't in shared or exported files, and pictures drawn by an AI in its chat don't come with its copied text.
- If Android closes the app while the camera is open, unsaved writing is lost.
- If the text size is changed while Dayflow stays on the screen, words can be cut off until it is opened again.

### Next

Nothing is planned. The owner decides.

## Richer plans report (2026-12-29)

Asked for by the owner after M9, with pictures of how ChatGPT shows a recipe. Tested in Dayflow Test. The owner then asked for the installed app to be updated, now version code 11. It kept its data and opened without errors.

### Implemented

- "Plan with AI" and "Copy AI prompt" ask for a description, what to prepare, explained steps, tips and, for food, estimated nutrition. Something simple, like a call, stays short
- Cards for ingredients with amounts and kcal, for steps with their explanation, and for nutrition with its parts
- How many ingredients are ready, the progress of the steps, and "Start again", which asks first
- Plans with a table or explained steps are changed as Markdown, with a preview, and keep everything
- Words inside a plan follow the plan's language

There is no database change and no new package. New code is `plan-parts.ts`, `task-card.tsx`, `nutrition-card.tsx`, `facts-row.tsx`, `editor-text.ts` and `content-language.ts` in `src/features/markdown`. Decisions 69–71 are in [DECISIONS.md](DECISIONS.md).

### Results

| Check                                                         | Result                                                                                                  |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Real answers to the new prompt                                | Claude Haiku in Thai and Sonnet in English: every part was recognised. ChatGPT and Gemini weren't tried |
| Paste, check, save, start, tick, start again, change the text | Passed on the phone in Thai                                                                             |
| Light and dark, text at 150%                                  | Passed on the phone for the activity screen                                                             |
| Type check, lint, format, tests                               | Passed                                                                                                  |

### Known limitations

- There were no photos yet. An emoji is shown instead (decision 70).
- An AI that writes the text differently gives ordinary lists and tables.
- Nutrition numbers are the AI's estimates. The table is for one serving, but the ingredients can be for more.
- TalkBack wasn't tested.

### Next

Photos of the user's own, reported above.

## M9 report (2026-12-29)

### Implemented

- "Plan with AI" on the writing screen: describe your plans, copy a prompt into any AI, and paste its answer back
- The whole prompt is on the screen. Busy times (without titles) and names of templates are added only when the user turns them on, and single ones can be left out
- A screen to check the answer: change, fix or untick each activity, with warnings about unclear times, overlaps and activities that are already planned. Nothing is saved before that
- One-time and repeating activities, reminders, and templates from the Library by name
- The older "Paste answer" for templates also works when the AI writes something around the code block

There is no database change, no new package and no new phone permission. New code is `src/features/planning`, `src/app/ai`, `src/hooks/use-ai-clipboard.ts` and `src/components/ui/check-row.tsx`. Decisions 65–68 are in [DECISIONS.md](DECISIONS.md).

### How to test

1. Tap +, then "Plan with AI". Write what you want to plan, in Thai or English.
2. Turn on "My busy times" and tap a time to leave it out. Read the prompt below.
3. Tap "Copy AI prompt", paste it into any AI and copy its answer.
4. Come back and tap "Paste answer". Change one activity with the pencil, untick another, and save.
5. Try pasting something else, such as a message. Dayflow says that it found no activities.

### Results

Tested in Dayflow Test. The owner then asked for the installed app to be updated, now version code 10. It opened without errors, and so did "Plan with AI".

| What                                                                               | Result                                                                                                                                                 |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The prompt on the screen is what is copied                                         | Passed on the phone, compared as text. Busy times had no titles, and one that was left out was gone                                                    |
| Real answers in English and Thai                                                   | Passed for Claude Haiku and Sonnet: 18 activities, all read correctly. One answer of each language also on the phone. ChatGPT and Gemini weren't tried |
| Real answers to the older recipe prompt                                            | Passed in tests for both, also with text around the code block                                                                                         |
| Thai digits, the year 2569, "18.00"                                                | Passed on the phone                                                                                                                                    |
| Unclear date or time, wrong weekday, past time, already planned, cut off, pictures | Passed on the phone: each one was explained, and none was saved by itself                                                                              |
| Text that isn't an answer, or the prompt itself                                    | Passed on the phone: explained, and nothing was changed                                                                                                |
| Changing an activity before saving, templates and repeats                          | Passed on the phone                                                                                                                                    |
| All or nothing when saving                                                         | Passed in tests                                                                                                                                        |
| What the user wrote is kept if Android closes the app                              | Passed on the phone                                                                                                                                    |
| Thai and English, light and dark, text at 150%                                     | Passed on the phone, in dark English at 100% and light Thai at 150%                                                                                    |

### Problems found and fixed

- The prompt told the AI to use this year, which would have put January's activities in the past at the end of December.
- An answer could be made so that a new picture appeared where one was taken out.
- An unclear time opened on the text. It now opens on the time.

### Known limitations

- An answer can't be shared to Dayflow with Android's Share button: that opens the import of a template. It has to be copied and pasted.
- Two AIs can understand the same words differently. For "วันศุกร์หน้า", one chose 1 January and the other 8 January. That is why every date is shown before saving.
- If Android closes Dayflow while an answer is being checked, it has to be pasted again.
- Moving activities that are already planned was left out (decision 68).
- TalkBack wasn't tested.

### Next

Richer plans, asked for by the owner. See the report above.

## M8 report (2026-12-29)

Tested in Dayflow Test. The owner then asked for the installed app to be updated, now version code 9. It opened without errors. No backup folder is chosen there yet: the owner does that once.

### Implemented

- Automatic backup to a folder the user chooses once. It saves a copy when they leave the app, if something changed
- Old copies are removed: the last one of 7 days and of 3 months before them stay
- "Restore a copy" lists the copies by date with what is in each, and opens any other file
- What was in the app before each of the last 5 restores can be brought back
- "Send or save a copy", and a reminder on Today once a month to send one off the phone
- A notice on Today if changes stay without a backup for 3 days, and what is wrong in Settings

There is no database change, no new package and no new phone permission. New code is `src/features/backup`, `src/app/backups.tsx` and `src/components/ui/switch-row.tsx`. Decisions 56–64 are in [DECISIONS.md](DECISIONS.md).

### How to test

1. In Settings, under "Your data", tap "Choose backup folder". Make a folder in Documents and choose it.
2. Change something and leave the app. The time of the last backup in Settings changes.
3. Tap "Restore a copy", choose one and replace. Then bring back what you had from the same list.
4. Rename the folder in the phone's file manager and tap "Back up now". Dayflow asks for the folder again.
5. Tap "Send or save a copy" and send it to Drive or your computer.

### Results

The phone tests used the sample data from M7: 2,672 activities, a copy of 3.9 MB.

| What                                               | Result                                                                       |
| -------------------------------------------------- | ---------------------------------------------------------------------------- |
| A copy is saved on leaving the app                 | Passed on the phone, finished in about 0.6 seconds                           |
| Closing the app by force during a backup           | Passed on the phone 6 times: a complete copy stayed, and reopening caught up |
| A half-written file is removed                     | Passed in tests. The phone was always fast enough                            |
| Backup still works after the phone restarts        | Passed on the phone                                                          |
| Uninstall, install and restore                     | Passed on the phone: all data came back                                      |
| Which copies are kept, over 200 days               | Passed in tests                                                              |
| A damaged file, another file, and a missing folder | Passed on the phone: explained, and nothing was changed                      |
| Choosing a file by hand                            | Passed on the phone after a fix, up to the last question                     |
| The notices on Today                               | Passed on the phone in a build without the waiting time. The times in tests  |
| No space left on the phone                         | Passed in tests. Not tried on the phone                                      |
| Sending a copy                                     | Passed on the phone up to the Share Sheet. Nothing was sent to Drive or LINE |
| Thai and English, light and dark, text at 150%     | Passed on the phone, in dark English at 100% and light Thai at 150%          |

### Problems found on the phone and fixed

- "Choose a file" did nothing (decision 64).
- With the folder missing, the button to choose it again was hidden under "Change or turn off".

### Known limitations

- Copies in the folder are lost with the phone. Only a copy that was sent somewhere else helps then.
- Android doesn't say whether a file was really sent, so opening the Share Sheet counts for the monthly reminder.
- A Google Drive folder can't be used (decision 63).
- Copies have no password (decision 60).
- If Android closes the app just before the old copy of the day is deleted, both stay until the next backup.
- After restoring on a new phone, notifications and vivo's battery setting have to be allowed again.
- TalkBack wasn't tested.

### Next

M9 after approval.

## M7 report (2026-12-29)

Tested in Dayflow Test and accepted by the owner. The installed app was then updated to version code 8. It kept its data and opened without errors.

### Implemented

- History: everything completed or skipped, by day, with search and filters. It includes activities without a planned time and those whose template was deleted
- Routines: every repeat with its pattern, its next date and how many of its last 12 dates were done. Ended ones are folded at the end
- One routine: its upcoming dates, and each past one as done, skipped or missed
- "All 12 times" on a template that was finished more than once
- A clock button on Today that opens History and Routines

There is no database change and no new package. New code is `src/features/history`, `src/app/history.tsx`, `src/app/routine`, `src/app/template/[id]/history.tsx`, `src/components/ui/search-field.tsx` and `src/db/contains.ts`. Decisions 52–55 are in [DECISIONS.md](DECISIONS.md).

### How to test

1. On Today, tap the clock at the top. Search, and try the filters.
2. Tap Routines and open one. Compare its dates with Calendar.
3. Open its next date and skip it. Go back and look at the count. Reopen it.
4. Open a template you have finished more than once, and tap "All … times".
5. Delete a template, then find its finished activities in History.

### Results

The phone tests used sample data: 14 months with 2,672 finished activities.

| What                                                                         | Result                                                              |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Finished activities are on the right day, with a deleted template or no plan | Passed on the phone and in tests. Other time zones only in tests    |
| Search and filters, in English and Thai                                      | Passed. Thai search text only in tests                              |
| A long list scrolls smoothly                                                 | Passed on the phone: 4 slow frames of 632                           |
| Reading 100 of 10,652 finished activities                                    | 3 ms on the computer. Not measured on the phone                     |
| A routine shows the same dates as Calendar                                   | Passed on the phone for one week of a daily routine                 |
| Counts after skip, reopen, move, delete one and delete all upcoming          | Passed on the phone and in tests                                    |
| Thai and English, light and dark, text at 150%                               | Passed on the phone, in dark English at 100% and light Thai at 150% |

### Problems found on the phone and fixed

- After scrolling down, a search or filter left the list where it was, so the latest results were out of sight.
- A screen reader would have read a stray symbol before each routine.
- Deleting a finished activity whose template was gone said "The template stays in your Library". This was older than M7.

### Known limitations

- An ended routine can't be removed from the list (decision 55).
- The last date of an ended routine isn't counted if it was never started. It is still overdue on Today.
- With the keyboard open, it covers "Clear filters" when nothing matches, as in Library.
- TalkBack wasn't tested.

### Next

M8 after approval.

## M6 report (2026-12-29)

The owner ended the phone tests early and asked for the installed app to be updated, now version code 7. It opened without errors, and its new features were not tried there. What wasn't tried in Dayflow Test is listed below.

### Implemented

- Share a template or an activity as a Markdown file, or save it to a folder. An activity has its ticks, time, reminder and repeat
- Export the Library as one ZIP: all of it, or what the filter shows
- Import one or more Markdown or text files, or a ZIP. Everything is shown before it is saved
- Templates that are already in the Library are skipped. For a different one, the app asks: keep both, update mine or skip
- Import an activity as a new plan, with a new time if its own has passed
- Send text or files to Dayflow from other apps
- A warning before editing a text that the visual editor can't keep

There is no database change. The new packages are `expo-sharing`, `expo-document-picker` and `fflate`. New code is `src/features/files`, `src/app/import`, `src/app/+native-intent.ts`, and `write-ticks.ts` and `rich-text-limits.ts` in `src/features/markdown`. Decisions 45–51 are in [DECISIONS.md](DECISIONS.md).

### How to test

1. In Library, tap the arrows at the top, then "Export all templates", and save the ZIP to a folder.
2. Tap "Import files" and choose that ZIP. Everything is "Already in Library".
3. Open a template, tap the share button and send it to LINE, Drive or email.
4. Change that template, then import its file. Try "Keep both" and "Update mine".
5. Share an activity to a folder, import it and check its ticks and time.
6. In another app, share some text or a Markdown file to Dayflow.

### Results

| What                                                                    | Result                                                                                                              |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| A template and an activity come back the same                           | Passed in tests                                                                                                     |
| A ZIP of 100 templates is imported, and a second time adds nothing      | Passed on the phone and in tests                                                                                    |
| Exporting the Library as a ZIP, to a folder and to the Share Sheet      | Passed on the phone up to the Share Sheet. Nothing was sent to LINE, Drive or email                                 |
| Sharing an activity                                                     | Passed on the phone up to the Share Sheet                                                                           |
| An activity is imported with its ticks, and with a new time             | Passed on the phone and in tests                                                                                    |
| A damaged ZIP, pictures, activities in a ZIP and a file that isn't text | Passed on the phone and in tests: explained, and nothing else was stopped                                           |
| Keep both, update mine and skip                                         | Passed in tests. Not tried on the phone                                                                             |
| Receiving text and files from other apps                                | **Not tried on the phone.** Tests use a pretend phone. The first version read a shared file's address, not its text |
| Text that isn't saved stays when something is shared to Dayflow         | **Not tried**                                                                                                       |
| The warning before editing, and "Save a copy", whose code moved         | Passed on the phone                                                                                                 |
| Thai, light mode and text at 150% on the new screens                    | **Not tried.** All tests on the phone were in dark English at 100%                                                  |

### Known limitations

- Pictures aren't imported or exported (decision 45).
- A `.txt` file sent from another app can't be read, and "Open with" doesn't offer Dayflow (decision 48). "Import files" reads both.
- Dayflow is offered when sharing any file of an unknown type, because many apps don't know Markdown files.
- After Android closes Dayflow, opening it from the recent apps could show the last shared text again. Nothing is saved by itself.
- What wasn't saved in an import is lost if Android closes the app. The file is still there.
- TalkBack wasn't tested.

### Next

M7 after approval.

## M5 report (2026-12-28)

Tested in Dayflow Test and accepted by the owner on 2026-12-29. The installed app was then updated to version code 6, and its templates were unchanged.

### Implemented

- Repeat daily, weekly on chosen days, monthly or yearly, every 1 to 99 of them, with or without an end date. For templates, own activities, and activities that are already planned
- Change or delete only this one, this and later, or all upcoming
- Each date has its own ticks, and can be started, skipped, moved or edited by itself
- Repeats in Today, all three calendar views, the overlap warnings and the reminders
- "Update from template" for all upcoming dates
- Reminders for 60 days ahead, and one that asks to open Dayflow before they run out

There is no new package. Migration `0006` adds three tables and two columns. New code is `src/utils/recurrence.ts`, `occurrences.ts` and `series.ts` in `src/db/repositories`, `repeats.ts`, `repeat-fields.tsx`, `describe-repeat.ts` and `scope-dialog.tsx` in `src/features/activities`, and `choice-dialog.tsx` in `src/components/ui`. Decisions 41–44 are in [DECISIONS.md](DECISIONS.md).

### How to test

1. Open a template, tap Schedule, choose Weekly and two days, and save.
2. In Calendar, open a later date. Change its time with "Only this one", then another with "This and later".
3. On Today, tap + and write an activity that repeats daily, at the same time as the first. Read the overlap warning.
4. Start one date and tick a step. Open the next date: it has no ticks.
5. Delete "This and later" from a date, and look at Calendar.

### Results

| What                                                                                  | Result                                                                                              |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Every pattern, with the 31st, 29 February, New Year and clock changes                 | Passed in tests. On the phone: daily, weekly, monthly on the 31st, and every 2 years                |
| Change and delete with each choice; earlier, started, finished and skipped dates stay | Passed on the phone and in tests                                                                    |
| Today, Calendar, overlaps and reminders show the same dates                           | Passed on the phone and in tests                                                                    |
| Missed dates leave Today and stay in Calendar                                         | Passed in tests                                                                                     |
| "Update from template" changes upcoming dates and leaves separate ones                | Passed on the phone and in tests                                                                    |
| Alarms on the phone match the dates, 60 days ahead, with the reminder to open Dayflow | Passed on the phone                                                                                 |
| Reminders survive an update of the app                                                | Passed on the phone                                                                                 |
| A reminder arrives with the app closed and the phone locked                           | Passed on the phone, after changing its battery setting                                             |
| All reminders are set again after a restart, without opening Dayflow                  | Passed on the phone. It took about a minute after unlocking                                         |
| Stop a repeat, make a planned activity repeat, reopen a skipped date                  | Passed on the phone and in tests                                                                    |
| A reminder arrives after a restart, and tapping it opens the right date               | Passed on the phone, checked by the owner                                                           |
| Setting 300 reminders is quick                                                        | Passed on the phone: all were set within about a second of opening the app                          |
| An M4 database upgrades with nothing lost                                             | Passed in tests. On the phone, the templates of the installed app were kept. It had nothing planned |
| Thai and English, light and dark, text at 150%                                        | Passed on the phone, in dark English at 100% and light Thai at 150%                                 |

### Problems found on the phone and fixed

- In Thai, "Never" under "Repeat ends" said "doesn't repeat".
- An activity gave the end of the whole repeat, even when its pattern changes earlier.
- "Every day" was shown twice.

### Known limitations

- Without vivo's battery setting, the phone deletes all reminders of a repeat about 10 seconds after the app is left, and again after a reminder arrives. With "Allow background power usage" they stay. Allow it for Dayflow Test separately.
- After a restart, no reminder arrives until the phone has been unlocked, and for about a minute after that.
- A repeat keeps the time zone it was made in. Its times can be changed only in that zone.
- TalkBack wasn't tested.

### Next

M6 after approval.

## Own activities report (2026-12-28)

Asked for by the owner after M4. Tested in Dayflow Test and accepted by the owner. The installed app was then updated to version code 5, and its templates were unchanged.

### Implemented

- Write and schedule an activity without the Library: + on Today and Calendar, or a tap on a free time
- Bold, italic, headings, bullets, numbers and checkboxes, shown as they will look
- Date, time, reminder (or none) and category on the same screen, with warnings for overlaps and for a reminder whose time has passed
- "Choose from Library" on the writing screen
- Change the text until the activity is finished. Ticks stay with their steps
- Dayflow Test, a separate app for trying changes

There is no database change. The new packages are `react-native-enriched-html` and `mdast-util-to-markdown`. New code is in `rich-text.ts` and `rich-text-input.tsx` in `src/features/markdown`, `own-activity-editor.tsx` and `plan-fields.tsx` in `src/features/activities`, and `src/app/activity`. Decisions 38–40 are in [DECISIONS.md](DECISIONS.md).

### How to test

1. On Today, tap +. Write a title and some text in Thai, and try each button above the keyboard.
2. Tap "Time and reminder", choose a time and a reminder, and save.
3. In Calendar, tap a free time, choose "None" as the reminder, and save.
4. Open an activity, tap Start and tick a step. Tap the pencil, add a step and save.
5. Tap +, then "Choose from Library".
6. Write something and press Back without saving.

### Results

| What                                                                | Result                                                                                                                         |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Thai typing: vowels, tone marks, deleting, bold inside a line       | Passed on the phone with Gboard                                                                                                |
| The saved text looks as it was written                              | Passed on the phone and in tests                                                                                               |
| Ticks stay with their steps after adding one                        | Passed on the phone and in tests                                                                                               |
| A reminder arrives, and "None" sets no alarm                        | Passed on the phone, with the app open. An earlier one was lost because vivo's battery setting wasn't allowed for Dayflow Test |
| Scheduling from the Library and returning to Today                  | Passed on the phone                                                                                                            |
| Thai and English, light and dark, text at 150%                      | Passed on the phone, in dark English at 100% and 150%, and light Thai at 150%                                                  |
| Saving, editing and the unsaved-changes question in a release build | Passed on the phone                                                                                                            |

### Known limitations

- See decision 39 for the editor's limits.
- An unsaved draft is lost if Android closes the app or the phone's text size is changed.
- Scheduling from the Library was started from Today, not from Calendar, in the phone test.
- TalkBack wasn't tested.

## M4 report (2026-12-28)

Tested in Expo Go and accepted by the owner. The installed app was then updated to version code 4, and its templates were unchanged.

### Implemented

- Calendar tab with Day (a timeline), Week (a list of seven days) and Month (a dot for each activity)
- Arrows, swiping, a Today button and a jump to any date
- Schedule from the calendar with + or by tapping a free time
- "Next half hour", "30 min later" and "1 h later" when changing a time
- A warning that names overlapping activities before saving, and an "Overlaps" label in Day and Week

The owner also asked for an app icon. Dayflow now has its own icon, opening screen and reminder symbol, instead of Expo's. See [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).

There is no database change and no new package. New code is in `src/features/calendar`, `overlaps.ts` and `overlap-notice.tsx` in `src/features/activities`, and `src/app/schedule.tsx`. Decisions 33–37 are in [DECISIONS.md](DECISIONS.md).

### How to test

1. Open Calendar and tap a free time. Choose a template and save.
2. Schedule another at the same time, and read the warning before saving.
3. Open one, tap "Change time or reminder" and try the three shortcuts.
4. Move one past midnight and look at both days.
5. Swipe between days, weeks and months. Tap a day in Month.

### Acceptance criteria

| Criterion                                                                | Result                                                              |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| Activities are on the right days in all three views, past midnight too   | Passed on the phone and in tests                                    |
| Activities planned in another time zone                                  | Passed in tests; not tried on the phone                             |
| Schedule from the calendar and return to that day                        | Passed on the phone                                                 |
| Moving an activity updates the calendar and its reminder                 | Passed in the installed app: the reminder came at the new time      |
| Overlaps are shown before saving and in Day view, and never block saving | Passed on the phone                                                 |
| A day with 20 activities stays readable and scrolls smoothly             | Passed on the phone with sample data: 3 slow frames of 414          |
| Thai and English, light and dark, text at 150%                           | Passed on the phone, in dark English at 100% and light Thai at 150% |

### Known limitations

- Expo Go logs an error when it sets up the notification channel, and notifications aren't allowed for it. So reminders can only be tested in the installed app.
- A reminder arriving while the phone is locked hasn't been tested. The phone was unlocked before the time in both attempts.
- Activities started without a planned time aren't in the calendar. M7 adds history.
- An activity still needs a template, so there are no quick events. (Added afterwards: see the report above.)
- TalkBack wasn't tested.

### Next

M5 after approval.

## One-time reminders report (2026-12-28)

The owner ended the phone tests early and accepted the result. What wasn't tested is listed below.

### Implemented

- One reminder for each activity: none, at the start, or 10 min, 30 min, 1 h or 1 day before. New activities start with 10 min before
- The reminder follows the activity when it is changed, started, skipped, reopened or deleted
- Tapping a reminder opens its activity
- A notice and a button when notifications are off, and a warning when a reminder's time has already passed
- Settings: reminder status, a test reminder, help for vivo phones, "Save a copy" and "Use a saved copy"
- Dayflow as its own installed app, `app.dayflow.planner`

New code is in `src/features/reminders`, `src/features/settings/data-copy.ts`, `src/db/database-copy.ts`, `plugins/with-release-signing.js` and migration `0005`. Decisions 26–32 are in [DECISIONS.md](DECISIONS.md).

### Results

| Check                                                                            | Result                                                  |
| -------------------------------------------------------------------------------- | ------------------------------------------------------- |
| A reminder arrives on time with the app closed                                   | Passed on the phone, after changing its battery setting |
| Tapping it opens the right activity from a closed app, and Back goes to Today    | Passed on the phone                                     |
| Change, start, skip, reopen and delete set or cancel the reminder                | Passed on the phone                                     |
| Updated or deleted template: the reminder still arrives, with the updated title  | Passed on the phone                                     |
| Notifications refused: the activity is saved and shows the notice                | Passed on the phone                                     |
| A reminder survives an app update, and keeps its moment in another time zone     | Passed on the phone                                     |
| An M3 database upgrades with nothing lost                                        | Passed in tests                                         |
| Data moved from Expo Go to the installed app with the copy buttons               | Passed on the phone; every table is identical           |
| Phone locked, left idle, restarted or turned off; app force stopped              | Not tested                                              |
| A shown notification disappears when its activity is started, skipped or deleted | Not tested on the phone                                 |
| New screens in Thai, in the light theme and with text at 150%                    | Not tested on the phone                                 |

### Problems found on the phone

- With its default battery setting, the vivo phone deletes Dayflow's alarms about 10 seconds after the app is left, so reminders don't arrive. "Allow background power usage" fixes it. See [DEVELOPMENT.md](DEVELOPMENT.md).
- Saving an edited template closed the installed app, although the edit was saved. Fixed.
- After refusing Android's question, "Turn on notifications" opened the phone's settings straight away. Fixed, but not checked again on the phone.
- After a time zone change, Dayflow kept showing the old times until it was fully closed. Fixed: it reads the time zone again whenever you return to it. Passed on the phone.

### Known limitations

- Dayflow can't tell whether a vivo phone is deleting its reminders.
- The app still has Expo's default icon. (Replaced on 2026-12-28. See the M4 report.)

### Next

M4, Calendar, after approval. The data in Expo Go stays until the owner decides to remove it.

## M3 report (2026-12-28)

### Implemented

- Schedule an activity from a template with a date, start and end. The end can be on the next day
- Change the time until it starts. Start, skip, reopen or delete it
- Today: in progress, overdue, today, upcoming and done today. "In progress" moved here from Library
- "Now" and "Overdue", updated every minute
- The next planned time on the template. Starting from a template asks whether to use the planned activity, if one is due
- "Update from template" for planned activities, which keeps the time
- Planned times that keep their moment in another time zone

New code is in `src/features/activities` (`plan.ts`, `today.ts`, `describe-plan.ts`, `plan-form.tsx`, `planned-time.tsx`), `src/utils/wall-time.ts`, `src/components/ui/date-time-dialog.tsx`, `src/app/template/[id]/schedule.tsx`, `src/app/activity/[id]/time.tsx` and migration `0004`. `@expo/ui` is now a direct dependency. Decisions 21–25 are in [DECISIONS.md](DECISIONS.md).

### How to test

1. Open a template, tap Schedule and save. Find it on Today.
2. Open it and tap Change time. Try an end after midnight.
3. Schedule one that ends in a few minutes, and leave Today open until it becomes overdue.
4. Skip and reopen a planned activity, then start it and tick some steps.
5. Edit the template, then tap "Update from template" on a planned activity.

### Acceptance criteria

| Criterion                                                                            | Result                                                        |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| Schedule, change, start, skip, reopen and delete; survives closing the app           | Passed on the phone                                           |
| Every activity is in the right section, and moves to Now and Overdue within a minute | Passed on the phone, with the app left open                   |
| Two planned activities from one template stay separate                               | Passed on the phone and in tests                              |
| An M2 database upgrades with nothing lost                                            | Passed in tests; the phone's templates and settings were kept |
| Thai and English, light and dark, text at 150%                                       | Passed on the phone                                           |

### Known limitations

- Midnight, daylight saving and changing time zone were tested automatically, not on the phone.
- The date dialog shows the Gregorian year in Thai, because it comes from Android.
- Start can't be undone, and the time can't be changed after starting.
- An activity needs a template, so there are no quick events yet.
- Confirmation dialogs are white in dark mode, as they were before M3. The cause hasn't been investigated.
- TalkBack and a release build weren't tested.

### Next

Simple one-time reminders, after approval.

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

- Finished activities can only be reached from their template, and only the latest one. If the template is deleted, they stay saved but can't be opened. (M7 added History.)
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

- Relative images show a placeholder. They were planned for M6 and moved to a later step (decision 45). Web images need a connection the first time.
- Unsaved edits are lost if Android closes the app.
- A 10 KB document takes about 260 ms to parse in development mode on the test phone. Not measured in a release build.
- The AI prompt hasn't been tried with real answers from each assistant. (M9 tried it with two Claude models.)
- Cover photos were planned for M6, and moved with image import.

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
