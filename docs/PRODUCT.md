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
- Every activity can be changed until it is finished. The user sees and edits the ticks together with the text. A copy of a template whose text was changed becomes the user's own: it no longer offers updates from the template, and the template stays as it was. Changing only the time doesn't do that (decision 104).
- An own activity without a title gets the first line of its text as the title.
- A planned activity always has a start and an end. It can be read and skipped, but its steps can be ticked only after Start.
- Start is there from the day of the plan on (decision 106). Before it, the activity says when it can be started. To do it earlier, the user moves it. An alarm that rings just before midnight can still start one of the next day.
- "Undo start" makes a planned activity "not started" again, with its reminder. It clears the ticks, and asks first if there are any.
- An activity can end on a later day. One of a day or longer, such as a trip, can't repeat. It is a bar above the other activities of its days. For today itself it is a line below them, and never the large card. It isn't counted in what is done today until it ends (decision 90).
- An activity is overdue when its planned end passes and it hasn't been started. It stays on Today until the user starts, skips, changes or deletes it.
- Setting a time asks when it starts and when it ends, each with a date and a time, to the minute (decision 96). Repeat and Reminder have windows of their own, and Event is one tap (decision 95).
- An activity has one reminder or none. New ones start with 10 minutes before. The app says so before saving if a reminder's time has already passed.
- A reminder is a notification, or an alarm that rings until the user answers with Start, Snooze or Stop (decision 100). New ones are notifications.
- A reminder disappears when its activity is started, skipped or deleted, and moves with its time.
- Activities may overlap. The app names the others before saving and never stops the user. Only planned and started activities count, and one that ends as another starts doesn't overlap it. A trip only overlaps other activities of a day or longer, because it has plans of its own.
- The calendar shows activities with a planned time, at that time, also when they are finished or skipped.
- Changing the template never changes a planned time or its reminder.
- A planned time stays the same moment when the user travels: 18:00 in Bangkok is shown as 20:00 in Tokyo.
- A repeat is daily, weekly on chosen days, monthly on a date or yearly, every 1 to 99 of them, with or without an end date. Months without the day use their last one.
- Changing a repeat never asks which dates: the change is for all to come, and for the opened one if it was the latest to begin (decision 107). Earlier dates never change. A date that was missed, or changed separately before, is edited by itself.
- Deleting a repeat asks which dates: only this one, this and later, or all upcoming. What was started, finished or skipped is never deleted with the others.
- A date the user changed separately keeps its changes when the repeat changes, and its page says so. Deleting includes them, and says how many there are.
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
- Dayflow never sends anything to an AI. "Plan with AI" writes a prompt that the user gives to an AI app of their choice from Android's list, or copies, and reads the answer they paste (decision 98). They send it there themselves. "See what is sent" shows exactly the text that is given.
- The prompt has what the user wrote, when they want to do it if they chose that, the date, time and time zone, the language and the category names. Busy times and names of templates are added only when the user turns them on. Titles of activities, notes, ticks and history are never in it. Busy times don't have trips, so that the AI can plan something during one.
- The prompt asks for what is needed to do the activity: a description, what to prepare, explained steps and, for food, estimated nutrition. Something simple, like a call, gets none of that. Pictures, live data, mini apps, nutrition and tips are optional parts: only where the activity needs them, or when the user asks (decision 82). Food is the exception: everything to eat or drink has nutrition, for the summary (decision 108), and recipes have pictures of the dish and its ingredients, unless the user turned pictures off (decision 83).
- An answer can have mini apps, such as a servings calculator, a timer or a chart, unless the user turned them off. They work without internet, and can't see or change anything in Dayflow. They remember what the user did, also in backups. In a repeat, a new date starts with the amounts of the last one, and nothing ticked (decision 80). The user can try one before saving. The checklist stays outside of it, and only that counts for progress and history.
- An answer can have the weather, a map, photos or an exchange rate, unless the user turned them off. They load when a saved plan is opened. Without internet, they say so and offer to try again, and the rest of the plan works as always (decision 81).
- An answer can only add activities. The user checks each one first, and what isn't clear has to be fixed or left out. Nothing is saved before that, and then all of it or nothing.
- The summary counts what was completed, under its planned day, and doesn't need anything filled in. Time is from Start to Complete, or the planned time if one of them was forgotten. Calories are those of one serving, from the nutrition in the plan. The page says how many food plans have none (decision 108).
- Restoring replaces everything. What was in the app is kept on the phone and can be brought back from the same list.
- The original Markdown of a template is preserved exactly. Own activities are changed part by part, without Markdown signs, and the app writes their Markdown. What the user didn't change keeps its exact characters. The Markdown itself can be changed too (decision 93).

## Screens

Today, Calendar, Library and Settings tabs, plus the activity execution screen.

Today shows one day. A strip with the days of the week is at the top: dots are activities that are left, and a tick means that all of them are completed. A trip only counts on days without other activities. A tap shows another day, a swipe shows other weeks, and "Back to today" or the Today tab returns. The date and the strip stay visible while scrolling (decision 88).

For today itself, what comes next is always first (decision 97). It is a large card with a Start button, which starts it and opens it. The card says how soon it begins and, once its time has come, how much time is left. What the user is doing is on the card instead, with Continue: until its planned end or, if it was started late, for as long as it takes and at least an hour. A plan of a later day is never on the card, also if it was started (decision 106): one of tomorrow stays under Tomorrow. Below the card are the next 3, and "Show 4 more" opens the others. With fewer than 3 left, the first 3 of tomorrow are shown too.

What is left of today has its name, under "Not finished today": overdue, or started and left (decision 105). The first 3 are shown, and "Show 4 more" opens all of them in a small window. Only when nothing of today is left does the page say "That's all for today". A plan of tomorrow that was completed early stays under Tomorrow, with "Done early".

The rest is one line each, below: "2 from earlier days" (not finished), a trip, the next event, and "3 of 9 done". That counts only the plans of today and what was done without a plan. Skipped ones aren't counted. A tap opens the list in a small window. The one of what is done has everything completed or skipped today, and names the day of a plan of another day. "Skip all" in the lists of what isn't finished asks first.

A fast swipe to the side on Today shows the next day or the one before. A row of today can be slid slowly: to the right for Done, to the left for Skip (decision 102). The word appears while it moves, and the row turns green or yellow once letting go counts. "Undo" stays for 6 seconds. This works below the large card, in the lists of what isn't finished, and to the left only for the first ones of tomorrow. Done doesn't need Start, and leaves the ticks as they are.

Other days show everything planned on them, as in Calendar.

Activities at the same time are together in one box, on today and on later days (decision 91). From four on, the box shows two, and a tap opens the others. If the first activity of today shares its time, the others are on its card. After scheduling an activity from Today, its day is shown.

The + button on Today and Calendar, and a tap on a free time, open New activity. It asks "What do you want to do?" and has the time, "More", and three ways to begin: an AI, the Library, or a blank page (decision 98). With a title, the AI can write the steps for it. "More" has the reminder, repeat, event, categories, cover and the text as .md, and what the user sets there gets a button on the page. The reminder is 10 minutes before, or at the start if that has passed, until the user chooses one.

Edit activity is the same page. On both, Save is the large button at the bottom, with "Add" beside it, and is dim until there is something to save (decision 99).

"Plan with AI" has three steps: ask, get the answer, and check. To ask, the user writes what they want or taps an idea, and can choose when. "More choices" has what the AI may add and the names of templates.

The clock button on Today opens Summary, History and Routines. Summary has a circle with the time of a week or a month, with a part for each category (decision 108). A tap on a part or on its line opens the plans of that category, and a tap on a plan opens its graphs: minutes for each day and, for food, calories. A plan can have several categories (decision 111): the first one gives it its icon and colour, the others are small badges, and its time is shared between them in the circle. Below the circle are the calories of each day. The arrows go to another week or month.

History has search and filters. Routines lists every repeat by its next date, with ended ones folded at the end. A routine is changed or deleted by opening one of its upcoming dates. A template has a link to every time it was done.

A plan shows its ingredients, steps and nutrition on cards, with how many are done. "Start again" removes the ticks of the steps after asking. A list or table that isn't recognised looks as it did before.

Calendar has three views (decision 89). The arrows and a swipe go to the next or previous one, which slides in beside it (decision 103), a tap on the title chooses a date, and "Back to today" returns.

- Day is a timeline with the strip of Today above it. An activity is a block in the colour of its category, as tall as it is long. Completed ones are pale, and overdue, missed and skipped ones are an outline. Two that overlap are side by side, and "+1" lists the others. A free time of half an hour to 3 hours between two activities is a dashed box: a tap on it, or on any other free place, plans something then.
- Week has the seven days side by side with all 24 hours. Short activities only show their icon. A tap on a day opens it.
- Month has up to three lines on each day, in the colours of its activities, and "+2" for more. Skipped ones aren't shown. A tap on a day lists its activities below, and a tap on its name opens it.

An activity that passes midnight is on both days in Day and Week, with a flat edge and the time it began or ends. On Today it says "Ends tomorrow at 01:30", and the page of the next day has it first, with "Until 01:30". Month and Today's strip have it on the day it starts. A trip is one bar across its days, and Day also says "Day 2 of 3". An activity with a cover shows that photo in all three views. In Month, a repeat has a line instead, or every day would have the same photo.

Library has everything the user made (decision 104). Large buttons open Scheduled, Events, Repeats and Templates, and show how much is in each. A line below them opens Done. Then comes what changed last. A plan can be in several groups, such as a birthday, and a repeat is one line with its next date. Each group has a search and a filter by category, which finds a plan under each of its categories, and the search of the Library looks in all of them. The three dots on a line open a menu with Edit, Time, Copy, Delete, "Save as template" and Share. Copy asks for a new time and starts with nothing ticked. Deleting a repeat asks for which dates. A finished activity can be copied, but not changed. A template has Schedule in the place of Time, and Favourite. The + button writes a new activity, and a new template on the page of the templates.

The page of the templates has a card that opens the ready-made ones: 22 in English and in Thai, in every category but Fun and Other. Each one has emoji on its lines and one mini app, such as a timer, a servings calculator, flashcards or a budget. Some also have the weather, a map, photos or an exchange rate. A tap shows a template and lets the user try it, and "+" adds it. Nothing is added by itself.

Library has "Import or export". A template and an activity have a share button, which shares the file or copies its text. A ZIP file and a backup are shared or saved to the phone. Text and files can also be sent to Dayflow from other apps.

## Scope

The MVP is M0–M3 plus simple one-time reminders. Repeating activities and reminders came in M5.

Import and export, with ZIP and sharing, came in M6. Photos aren't in these files.

The user's own photos, for the cover, ingredients and steps of a plan, came after M9. They are added while editing, from the gallery, the camera or a web link.

History and routines came in M7.

Automatic backup, a list of copies to restore, and sending a copy came in M8. Sync is not planned while there is one phone.

Planning with any AI by copy and paste came in M9. Pictures in those plans came later: the AI describes them, and a free website makes them (decision 78). Mini apps came after that (decision 79). Suggesting new times for activities that are already planned was left out.

Smart scheduling, sync between devices and accounts are not planned yet.
