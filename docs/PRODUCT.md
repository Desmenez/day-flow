# Product

Dayflow helps people plan their day and gives them what they need to do each activity, at the moment they need it. It is neither a note-taking app nor a plain to-do list.

**The core loop:** bring in a Markdown document (such as a recipe from ChatGPT, Claude or Gemini) → schedule it → get a reminder → open the activity → tick off its steps.

For something that won't be reused, the user writes the activity itself, without a template.

## Concepts

| Concept           | Meaning                                                                                                           |
| ----------------- | ----------------------------------------------------------------------------------------------------------------- |
| Activity template | A reusable Markdown document in the Library: a recipe, workout or checklist                                       |
| Activity          | One time the user does something, with its own content and its own checklist progress. It can have a planned time |
| Own activity      | An activity the user wrote without a template                                                                     |
| Repeat            | An activity that happens on many dates. Each date has its own ticks                                               |
| Routine           | A repeat, seen as a whole: its pattern, what comes next, and which dates were done, skipped or missed             |
| Fixed activity    | Has a set time, such as a meeting                                                                                 |
| Flexible activity | Can move when the day changes, such as cooking or exercise                                                        |

Fixed and flexible are not in the app. The user moves every activity, so the label would do nothing yet. They can be added when Dayflow suggests new times, with existing activities treated as fixed until the user says otherwise.

## Rules

- Editing or deleting a template never changes activities made from it. One in progress offers "Update from template"; a finished one never changes.
- An own activity can be changed until it is finished. The user sees and edits the ticks together with the text. A copy of a template is changed only by "Update from template".
- An own activity without a title gets the first line of its text as the title.
- A planned activity always has a start and an end. It can be read and skipped, but its steps can be ticked only after Start.
- An activity can end on a later day. One of a day or longer, such as a trip, can't repeat. It is a bar above the other activities of its days, on Today too, and not the large card there. It isn't counted in what is done today until it ends (decision 90).
- An activity is overdue when its planned end passes and it hasn't been started. It stays on Today until the user starts, skips, changes or deletes it.
- An activity has one reminder or none. New ones start with 10 minutes before. The app says so before saving if a reminder's time has already passed.
- A reminder disappears when its activity is started, skipped or deleted, and moves with its time.
- Activities may overlap. The app names the others before saving and never stops the user. Only planned and started activities count, and one that ends as another starts doesn't overlap it. A trip only overlaps other activities of a day or longer, because it has plans of its own.
- The calendar shows activities with a planned time, at that time, also when they are finished or skipped.
- Changing the template never changes a planned time or its reminder.
- A planned time stays the same moment when the user travels: 18:00 in Bangkok is shown as 20:00 in Tokyo.
- A repeat is daily, weekly on chosen days, monthly on a date or yearly, every 1 to 99 of them, with or without an end date. Months without the day use their last one.
- Changing or deleting a repeat asks which dates: only this one, this and later, or all upcoming. Dates that have begun never change, and what was started, finished or skipped is never deleted with the others.
- A date the user changed separately keeps its changes when the repeat changes. The app says how many there are. Deleting includes them, and says so too.
- A date is missed when it wasn't started and a later one has begun. It leaves Today and stays in Calendar, where it can still be started. So Today never shows more than the latest missed one.
- A repeat keeps the clock time of the time zone it was made in, also when the clocks change there.
- "Update from template" changes all upcoming dates of a repeat. Deleting the template doesn't end it.
- Ticks follow a step only when the match is certain. The app says how many would be lost before updating.
- Completing and skipping can be undone with Reopen, which keeps the ticks. An activity skipped before it started goes back to planned.
- Each occurrence has independent checklist progress.
- Finishing a checklist doesn't complete the activity unless the user turns that on in Settings.
- History has everything that was completed or skipped, under the day it was finished. It includes activities without a planned time and those whose template was deleted. Missed dates aren't in it, because nothing was done on them.
- A routine counts its last 12 dates that were done, skipped or missed, such as "Done 9 of the last 12". Only done ones count as done. Deleted dates, and one that can still be done on Today, aren't counted. There are no streaks.
- A repeat without dates left stays in Routines as ended, with its past. One that was deleted before its first date is gone.
- The app never moves or deletes activities without approval.
- Import shows what is in a file before anything is saved. A template that is already in the Library isn't added again. If the user's own is different, the app asks, and keeps both unless told otherwise.
- An imported activity is a new, planned own activity. The user checks its time first. If a one-time activity's time has passed, the app suggests a new one.
- Exporting never changes the text of a template or an activity. A file of an activity has its ticks, time and reminder.
- With a backup folder chosen, Dayflow saves a copy there when the user leaves the app and something changed. It keeps the last copy of 7 days and of 3 months before them, and never deletes a copy the user saved.
- If changes stay without a backup for 3 days because of a problem, Today says so. Once a month it reminds the user to send a copy off the phone, unless that is turned off.
- Dayflow never sends anything to an AI. "Plan with AI" writes a prompt that the user copies into any AI, and reads the answer they paste. The prompt on the screen is exactly what is copied. It shows its first lines until the user opens all of it (decision 84).
- The prompt has what the user wrote, the date, time and time zone, the language and the category names. Busy times and names of templates are added only when the user turns them on. Titles of activities, notes, ticks and history are never in it. Busy times don't have trips, so that the AI can plan something during one.
- The prompt asks for what is needed to do the activity: a description, what to prepare, explained steps and, for food, estimated nutrition. Something simple, like a call, gets none of that. Pictures, live data, mini apps, nutrition and tips are optional parts: only where the activity needs them, or when the user asks (decision 82). Food recipes are the exception: they always have pictures of the dish and its ingredients, unless the user turned pictures off (decision 83).
- An answer can have mini apps, such as a servings calculator, a timer or a chart, unless the user turned them off. They work without internet, and can't see or change anything in Dayflow. They remember what the user did, also in backups. In a repeat, a new date starts with the amounts of the last one, and nothing ticked (decision 80). The user can try one before saving. The checklist stays outside of it, and only that counts for progress and history.
- An answer can have the weather, a map, photos or an exchange rate, unless the user turned them off. They load when a saved plan is opened. Without internet, they say so and offer to try again, and the rest of the plan works as always (decision 81).
- An answer can only add activities. The user checks each one first, and what isn't clear has to be fixed or left out. Nothing is saved before that, and then all of it or nothing.
- Restoring replaces everything. What was in the app is kept on the phone and can be brought back from the same list.
- The original Markdown of a template is preserved exactly. Own activities are written with visible formatting, and the app writes their Markdown. If a text has more than that editor can hold, such as a table, the user changes the Markdown itself and sees a preview.

## Screens

Today, Calendar, Library and Settings tabs, plus the activity execution screen.

Today shows one day. A strip with the days of the week is at the top: dots are activities that are left, and a tick means that all of them are completed. A trip only counts on days without other activities. A tap shows another day, a swipe shows other weeks, and "Back to today" or the Today tab returns. The date and the strip stay visible while scrolling (decision 88).

For today itself it shows, in order: how much is done, in progress, overdue, and planned for today. Tapping "3 of 9 done" opens what was completed or skipped today. Skipped ones aren't counted. A line marks the time now. The first activity planned for today is a large card with a Start button, which starts it and opens it. Once its time has come, the card says how much time is left. Other days show everything planned on them, as in Calendar.

Activities at the same time are together in one box, on today and on later days (decision 91). From four on, the box shows two, and a tap opens the others. If the first activity of today shares its time, the others are on its card. After scheduling an activity from Today, its day is shown.

The + button on Today and Calendar, and a tap on a free time, open the writing screen: a title, text with visible formatting, the time and the reminder. "Choose from Library" and "Plan with AI" are on that screen until the user writes something.

The clock button on Today opens History and Routines. History has search and filters. Routines lists every repeat by its next date, with ended ones folded at the end. A routine is changed or deleted by opening one of its upcoming dates. A template has a link to every time it was done.

A plan shows its ingredients, steps and nutrition on cards, with how many are done. "Start again" removes the ticks of the steps after asking. A list or table that isn't recognised looks as it did before.

Calendar has three views (decision 89). The arrows and a swipe go to the next or previous one, a tap on the title chooses a date, and "Back to today" returns.

- Day is a timeline with the strip of Today above it. An activity is a block in the colour of its category, as tall as it is long. Completed ones are pale, and overdue, missed and skipped ones are an outline. Two that overlap are side by side, and "+1" lists the others. A free time of half an hour to 3 hours between two activities is a dashed box: a tap on it, or on any other free place, plans something then.
- Week has the seven days side by side with all 24 hours. Short activities only show their icon. A tap on a day opens it.
- Month has up to three lines on each day, in the colours of its activities, and "+2" for more. Skipped ones aren't shown. A tap on a day lists its activities below, and a tap on its name opens it.

An activity that passes midnight is on both days in Day and Week, with a flat edge and the time it began or ends. On Today it says "Ends tomorrow at 01:30", and the page of the next day has it first, with "Until 01:30". Month and Today's strip have it on the day it starts. A trip is one bar across its days, and Day also says "Day 2 of 3". An activity with a cover shows that photo in all three views. In Month, a repeat has a line instead, or every day would have the same photo.

Library has a card that opens the ready-made templates: 22 in English and in Thai, in every category. Each one has emoji on its lines and one mini app, such as a timer, a servings calculator, flashcards or a budget. Some also have the weather, a map, photos or an exchange rate. A tap shows a template and lets the user try it, and "+" adds it. Nothing is added by itself.

Library has "Import or export". A template and an activity have a share button. Text and files can also be sent to Dayflow from other apps.

## Scope

The MVP is M0–M3 plus simple one-time reminders. Repeating activities and reminders came in M5.

Import and export, with ZIP and sharing, came in M6. Photos aren't in these files.

The user's own photos, for the cover, ingredients and steps of a plan, came after M9. They are added in Preview while editing, from the gallery, the camera or a web link.

History and routines came in M7.

Automatic backup, a list of copies to restore, and sending a copy came in M8. Sync is not planned while there is one phone.

Planning with any AI by copy and paste came in M9. Pictures in those plans came later: the AI describes them, and a free website makes them (decision 78). Mini apps came after that (decision 79). Suggesting new times for activities that are already planned was left out.

Smart scheduling, sync between devices and accounts are not planned yet.
