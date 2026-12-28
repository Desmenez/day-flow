# Data model

## Implemented

### `app_settings`

| Column       | Type              | Notes                                                           |
| ------------ | ----------------- | --------------------------------------------------------------- |
| `key`        | text, primary key | `theme` or `complete_when_all_checked`                          |
| `value`      | text              | Validated when read; an unknown value falls back to the default |
| `updated_at` | integer           | UTC milliseconds                                                |

### `categories`

Ten built-in rows, added by a migration. `name` is empty for those because the app translates them; custom categories will use it. `icon` is an Ionicons name and `color` is a palette token.

### `activity_templates`

| Column                                     | Notes                                                                                                 |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `id`                                       | UUID                                                                                                  |
| `title`, `description`, `duration_minutes` | Entered in the editor. These are what the app uses, not the front matter                              |
| `category_id`                              | A category in use can't be deleted                                                                    |
| `icon`, `color`                            | Optional overrides of the category's. No screen sets them yet                                         |
| `markdown`                                 | Exactly as written, including front matter                                                            |
| `is_favorite`                              | Changing it is not an edit                                                                            |
| `revision`                                 | Starts at 1 and goes up when the content changes. Activities compare it with the revision they copied |
| `created_at`, `updated_at`                 | UTC milliseconds                                                                                      |

### `tags` and `template_tags`

`tags.key` is the lower-case name, so capitals don't create duplicates. `template_tags.position` keeps the order the user typed. Unused tags are removed.

### `activities`

One time the user does something.

| Column                                                                                 | Notes                                                                                                          |
| -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `id`                                                                                   | UUID                                                                                                           |
| `template_id`                                                                          | Null if there never was a template, or it was deleted                                                          |
| `template_revision`                                                                    | The template's revision when its content was copied. 0 means the user wrote it without a template              |
| `title`, `description`, `category_id`, `icon`, `color`, `duration_minutes`, `markdown` | Copied from the template, or written by the user. Own activities have no description, icon, colour or duration |
| `status`                                                                               | `planned`, `in_progress`, `completed` or `skipped`. Checked by the app, not the database                       |
| `planned_start`, `planned_end`                                                         | Local clock times such as `2026-12-29T18:00`. An end after midnight has the next day's date                    |
| `planned_time_zone`                                                                    | The IANA zone those times are in. All three are set, or none                                                   |
| `reminder_minutes`                                                                     | Minutes before the planned start: 0 is at the start, and null is no reminder                                   |
| `started_at`                                                                           | Empty until it is started. Reopen uses this to choose between `planned` and `in_progress`                      |
| `finished_at`                                                                          | When it was completed or skipped. Emptied by Reopen                                                            |
| `created_at`, `updated_at`                                                             | UTC milliseconds. Ticking doesn't change `updated_at`                                                          |

### `checklist_items`

One row for each checkbox in the activity's Markdown. The step's text isn't stored, because the Markdown has it.

| Column        | Notes                                                                   |
| ------------- | ----------------------------------------------------------------------- |
| `id`          | UUID. Kept when an update moves the step                                |
| `activity_id` | Items are deleted with their activity                                   |
| `position`    | The checkbox's place in the document, from 0. Unique within an activity |
| `checked_at`  | UTC milliseconds, or null if not ticked                                 |

When the content is replaced, `match-ticks.ts` pairs old and new steps by section, parent step and text.

## Planned

This is a design, not a schema. Each table is added by the milestone that needs it.

```
categories 1─* activity_templates *─* tags
                    │ 1
                    │ * (optional; set to null if the template is deleted)
recurrence_series 1─* activities 1─* checklist_items
assets *─* activity_templates / activities
```

- **IDs** are UUIDs, so rows can be merged if sync is added.
- **Recurrence** uses RFC 5545 RRULE strings. An occurrence is identified by its series and original start time, and becomes a row only when it is edited, started or needed for a reminder.

## Time

| What                                      | Stored as                                    |
| ----------------------------------------- | -------------------------------------------- |
| Planned start and end                     | Local wall-clock time plus an IANA time zone |
| Reminder time                             | Not stored: worked out from the above        |
| Things that happened (completed, updated) | UTC milliseconds                             |

An activity belongs to its start date in the phone's current time zone. Today also shows one that began yesterday and hasn't ended.

`src/utils/wall-time.ts` converts between clock times and moments. A time skipped by daylight saving moves forward, and one that happens twice means the first. The device's time zone is always read from the system; `Asia/Bangkok` is never hardcoded.
