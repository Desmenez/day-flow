# Data model

## Implemented

### `app_settings`

| Column       | Type              | Notes                                                           |
| ------------ | ----------------- | --------------------------------------------------------------- |
| `key`        | text, primary key | `theme` or `complete_when_all_checked`                          |
| `value`      | text              | Validated when read; an unknown value falls back to the default |
| `updated_at` | integer           | UTC milliseconds                                                |

### `categories`

Twelve built-in rows, added by migrations. `name` is empty for those because the app translates them; custom categories will use it. `icon` is an Ionicons name and `color` is a palette token.

### `activity_templates`

| Column                                     | Notes                                                                                                 |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `id`                                       | UUID                                                                                                  |
| `title`, `description`, `duration_minutes` | Entered in the editor. These are what the app uses, not the front matter                              |
| `category_id`                              | The main category. One in use can't be deleted                                                        |
| `more_categories`                          | As in `activities`                                                                                    |
| `icon`, `color`                            | Optional overrides of the category's. No screen sets them yet                                         |
| `markdown`                                 | Exactly as written, including front matter                                                            |
| `is_favorite`                              | Changing it is not an edit                                                                            |
| `revision`                                 | Starts at 1 and goes up when the content changes. Activities compare it with the revision they copied |
| `created_at`, `updated_at`                 | UTC milliseconds                                                                                      |

### `tags` and `template_tags`

`tags.key` is the lower-case name, so capitals don't create duplicates. `template_tags.position` keeps the order the user typed. Unused tags are removed.

### `activities`

One time the user does something.

| Column                                                                                 | Notes                                                                                                                        |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `id`                                                                                   | UUID. For a date of a repeat, the repeat's ID and the date, such as `…@2026-12-29`                                           |
| `series_id`, `occurrence_date`                                                         | The repeat it belongs to, and its date there. The date stays when the activity is moved to another day                       |
| `template_id`                                                                          | Null if there never was a template, or it was deleted                                                                        |
| `template_revision`                                                                    | The template's revision when its content was copied. 0 means the user wrote it without a template                            |
| `title`, `description`, `category_id`, `icon`, `color`, `duration_minutes`, `markdown` | Copied from the template, or written by the user. Own activities have no description, icon, colour or duration               |
| `more_categories`                                                                      | The IDs of its other categories with commas, such as `family-friends,fun`. Empty for most, and never has `other`. Copied too |
| `status`                                                                               | `planned`, `in_progress`, `completed` or `skipped`. Checked by the app, not the database                                     |
| `planned_start`, `planned_end`                                                         | Local clock times such as `2026-12-29T18:00`. An end after midnight has a later date                                         |
| `planned_time_zone`                                                                    | The IANA zone those times are in. All three are set, or none                                                                 |
| `reminder_minutes`                                                                     | Minutes before the planned start: 0 is at the start, and null is no reminder                                                 |
| `is_alarm`                                                                             | Whether the reminder rings until it is answered. Means nothing without a reminder                                            |
| `started_at`                                                                           | Empty until it is started. Reopen uses this to choose between `planned` and `in_progress`                                    |
| `finished_at`                                                                          | When it was completed or skipped. Emptied by Reopen                                                                          |
| `created_at`, `updated_at`                                                             | UTC milliseconds. Ticking doesn't change `updated_at`                                                                        |

`markdown` can have a mini app: a code block that begins with ` ```html mini app: Title `. Its code is saved as the AI wrote it, up to 100 KB.

A line such as `🌐 weather: Chiang Mai` is shown with data from the internet (decision 81). The kinds are `weather`, `map`, `photos` and `currency`. The data is never saved in the database.

### `checklist_items`

One row for each checkbox in the activity's Markdown. The step's text isn't stored, because the Markdown has it.

| Column        | Notes                                                                   |
| ------------- | ----------------------------------------------------------------------- |
| `id`          | UUID. Kept when an update moves the step                                |
| `activity_id` | Items are deleted with their activity                                   |
| `position`    | The checkbox's place in the document, from 0. Unique within an activity |
| `checked_at`  | UTC milliseconds, or null if not ticked                                 |

When the content is replaced, `match-ticks.ts` pairs old and new steps by section, parent step and text.

### `recurrence_series`, `recurrence_parts` and `recurrence_removed_dates`

A repeat is a series with one or more parts. A part has the text, time and pattern for the dates from `start_date` to `end_date`. A change ends one part and begins another, so earlier dates can't change.

| Column of `recurrence_parts`                                     | Notes                                                               |
| ---------------------------------------------------------------- | ------------------------------------------------------------------- |
| `series_id`                                                      | Parts are deleted with their series                                 |
| `start_date`, `end_date`                                         | The start is always a date of the pattern. No end date means no end |
| `rule`                                                           | An RFC 5545 rule, such as `FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE`      |
| `start_time`, `length_minutes`, `time_zone`                      | The same clock time on every date, in this zone                     |
| `reminder_minutes`, `is_alarm`, and everything a template copies | As in `activities`                                                  |

**Dates aren't saved.** They are worked out from the parts. A date gets a row in `activities` only when it is started, completed, skipped or changed by itself. From then on it has its own text and time, and changes to the repeat leave it alone.

`recurrence_removed_dates` has the single dates that were deleted, so that the pattern doesn't give them again. When a repeat has no dates left, its series is deleted, and activities that were started or finished stay as ordinary ones.

History and routines (M7) didn't change the database. Whether a date was missed is calculated, never saved.

Rules are written and read only by `src/utils/recurrence.ts`. The 31st is saved as "the last of the days 28 to 31" (`BYMONTHDAY=28,29,30,31;BYSETPOS=-1`), which gives the last day of shorter months. A rule it didn't write is refused, not guessed at.

### `photos`

The user's pictures. A text refers to one as `![](photo:ID)`, on its first line for the cover, at the start of a task, or between the words, there with its size and side as the title (`"50% left"`). There is no foreign key, because the reference is in the text. A text can refer to a picture that is still being made. Which ones those are is in `expo-sqlite/kv-store`, because only this phone makes them.

| Column            | Notes                                                                                                                                              |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`              | The first 16 characters of the SHA-256 of `data`, so a saved picture never changes. One that an AI asked for has an ID made from its words instead |
| `data`            | A WebP file, at most 1280 pixels for a cover and 640 for a task                                                                                    |
| `width`, `height` | In pixels, so the screen doesn't move when the picture appears                                                                                     |
| `added_at`        | When it was last chosen. Unused pictures are deleted once this is more than a day ago                                                              |

### `mini_app_entries`

What the user did in a mini app (decision 80). There is no foreign key, because a date of a repeat has no row until it is started. The activity repository deletes entries with their activity, and moves them when an activity is made to repeat.

| Column       | Notes                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------- |
| `owner_id`   | The activity, or the series if it repeats                                                               |
| `date`       | The date in the repeat, or an empty text. A date without entries shows those of the last date before it |
| `mini_app`   | Made from its code by `miniAppId`, which must never change                                              |
| `data`       | JSON: `{"storage":{…}}` from code that uses `localStorage`, or else `{"fields":{…}}`. At most 50 KB     |
| `updated_at` | UTC milliseconds                                                                                        |

## Backups

M8 didn't change the database. A copy is the whole database as one file.

| Name                                | What                                                                       |
| ----------------------------------- | -------------------------------------------------------------------------- |
| `dayflow-auto-2026-12-29-180512.db` | Automatic. Dayflow deletes old ones                                        |
| `dayflow-2026-12-29-1805.db`        | Saved or sent by the user. Never deleted by Dayflow                        |
| `before-restore/1798542312000.db`   | In the app's own storage: what was there before one of the last 5 restores |

Dayflow Test's names begin with `dayflow-test-`, so both apps can use one folder.

The backup folder, the last result and the monthly reminder are in `expo-sqlite/kv-store` under the key `backup` (`backup-state.ts`), not in the database, because they belong to one phone.

## Files

Exported files are ordinary Markdown with details at the top. M6 didn't change the database.

```markdown
---
title: Morning run
category: exercise
duration: 45
tags:
  - health
dayflow:
  format: 1
  type: template
  id: 6f0c1d2e-0000-4000-8000-00000000abcd
  header: added
---

- [ ] Stretch
```

- **The text is never changed.** Other fields and comments of the user stay. Details that can't be read are kept as comments.
- `category` is the fixed English ID. Import also understands the names in both languages. Several have commas between them and the main one first, such as `cooking, family-friends`, and a YAML list is read too. A Dayflow from before decision 111 doesn't know such a line: it uses Other and says so.
- `header: added` means that Dayflow wrote the whole block, so import removes it again and the text is exactly as before.
- `format` goes up only when an older Dayflow would read a file wrongly. A file with a higher number isn't imported.
- **An activity** has `type: activity`, with `status`, `start`, `end`, `timezone`, `reminder` (minutes or `none`), `alarm` (`true` if the reminder is one), `repeat` (an RFC 5545 rule) and `repeat-until`. Its ticks are in the text. `status` is only for people to read: an imported activity is always planned, without a template.
- Favourites, revisions and when something was changed aren't in a file.

| Limit                | Value |
| -------------------- | ----- |
| One text             | 1 MB  |
| A ZIP, also unpacked | 20 MB |
| Texts in a ZIP       | 500   |

## Answers from an AI

M9 didn't change the database. "Plan with AI" asks for this format, in a code block:

```markdown
dayflow: schedule 1
timezone: Asia/Bangkok

## Clean the house

date: 2027-01-02 Sat
start: 10:00
end: 11:00
category: household
reminder: 10
repeat: weekly sat
until: 2027-03-31

- [ ] Vacuum

end of schedule
```

- Only `## ` and a title, `date`, `start` and `end` are needed. `template` has the exact name of a template in the Library.
- `repeat` is `daily`, `weekly mon,wed`, `monthly`, `yearly` or `every 2 weeks mon`. It isn't an RFC 5545 rule, because an AI writes plain words more reliably.
- Reading is more forgiving than the prompt: Thai digits and month names, Buddhist Era years and `18.30` are understood. A date that can mean two days, such as 05/01/2027, is never guessed.
- The number after `schedule` goes up only when an older Dayflow would read an answer wrongly. A higher number isn't read.
- An answer isn't saved. Each activity the user chooses becomes a normal own activity, a copy of a template, or a repeat.

| Limit                   | Value           |
| ----------------------- | --------------- |
| One answer              | 100,000 letters |
| Activities in an answer | 50              |
| Text of one activity    | 20,000 letters  |

What the user wrote for the AI is in `expo-sqlite/kv-store` under the key `ai-request` until they save the answer or clear it. So it isn't in backups.

## Planned

This is a design, not a schema. Each table is added by the milestone that needs it.

```
categories 1─* activity_templates *─* tags
                    │ 1
                    │ * (optional; set to null if the template is deleted)
recurrence_series 1─* activities 1─* checklist_items
                  1─* recurrence_parts, recurrence_removed_dates
assets *─* activity_templates / activities
```

- **IDs** are UUIDs, so rows can be merged if sync is added.

## Time

| What                                      | Stored as                                    |
| ----------------------------------------- | -------------------------------------------- |
| Planned start and end                     | Local wall-clock time plus an IANA time zone |
| Reminder time                             | Not stored: worked out from the above        |
| Things that happened (completed, updated) | UTC milliseconds                             |

An activity belongs to its start date in the phone's current time zone. Today also shows one that began yesterday and hasn't ended.

`src/utils/wall-time.ts` converts between clock times and moments. A time skipped by daylight saving moves forward, and one that happens twice means the first. The device's time zone is always read from the system; `Asia/Bangkok` is never hardcoded.
