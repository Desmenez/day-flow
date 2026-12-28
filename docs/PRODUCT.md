# Product

Dayflow helps people plan their day and gives them what they need to do each activity, at the moment they need it. It is neither a note-taking app nor a plain to-do list.

**The core loop:** bring in a Markdown document (such as a recipe from ChatGPT, Claude or Gemini) → schedule it → get a reminder → open the activity → tick off its steps.

## Concepts

| Concept           | Meaning                                                                                                                       |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Activity template | A reusable Markdown document in the Library: a recipe, workout or routine                                                     |
| Activity          | One time the user does something, with its own copy of the content and its own checklist progress. It can have a planned time |
| Fixed activity    | Has a set time, such as a meeting                                                                                             |
| Flexible activity | Can move when the day changes, such as cooking or exercise                                                                    |

Fixed and flexible are not in the app yet. M4 adds them with rescheduling, and treats existing activities as fixed until the user says otherwise.

## Rules

- Editing or deleting a template never changes activities made from it. One in progress offers "Update from template"; a finished one never changes.
- A planned activity always has a start and an end. It can be read and skipped, but its steps can be ticked only after Start.
- An activity is overdue when its planned end passes and it hasn't been started. It stays on Today until the user starts, skips, changes or deletes it.
- An activity has one reminder or none. New ones start with 10 minutes before. The app says so before saving if a reminder's time has already passed.
- A reminder disappears when its activity is started, skipped or deleted, and moves with its time.
- Changing the template never changes a planned time or its reminder.
- A planned time stays the same moment when the user travels: 18:00 in Bangkok is shown as 20:00 in Tokyo.
- Ticks follow a step only when the match is certain. The app says how many would be lost before updating.
- Completing and skipping can be undone with Reopen, which keeps the ticks. An activity skipped before it started goes back to planned.
- Each occurrence has independent checklist progress.
- Finishing a checklist doesn't complete the activity unless the user turns that on in Settings.
- The app never moves or deletes activities without approval.
- The original Markdown is preserved exactly.

## Screens

Today, Calendar, Library and Settings tabs, plus the activity execution screen.

Today shows, in order: in progress, overdue, planned for today, upcoming days, and done today. The upcoming list is there because the calendar comes in M4.

## Scope

The MVP is M0–M3 plus simple one-time reminders. Repeating reminders are in M5.

"Save a copy" and "Use a saved copy" in Settings move or keep all data by hand. Automatic backup and sync are in M8.

Smart scheduling, sync, accounts and AI features come after the MVP.
