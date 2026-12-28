# Data model

## Implemented

### `app_settings`

| Column       | Type              | Notes                                                           |
| ------------ | ----------------- | --------------------------------------------------------------- |
| `key`        | text, primary key | Currently only `theme`                                          |
| `value`      | text              | Validated when read; an unknown value falls back to the default |
| `updated_at` | integer           | UTC milliseconds                                                |

### `categories`

Ten built-in rows, added by a migration. `name` is empty for those because the app translates them; custom categories will use it. `icon` is an Ionicons name and `color` is a palette token.

### `activity_templates`

| Column                                     | Notes                                                                                      |
| ------------------------------------------ | ------------------------------------------------------------------------------------------ |
| `id`                                       | UUID                                                                                       |
| `title`, `description`, `duration_minutes` | Entered in the editor. These are what the app uses, not the front matter                   |
| `category_id`                              | A category in use can't be deleted                                                         |
| `icon`, `color`                            | Optional overrides of the category's. No screen sets them yet                              |
| `markdown`                                 | Exactly as written, including front matter                                                 |
| `is_favorite`                              | Changing it is not an edit                                                                 |
| `revision`                                 | Starts at 1 and goes up when the content changes. M2 will compare it with scheduled copies |
| `created_at`, `updated_at`                 | UTC milliseconds                                                                           |

### `tags` and `template_tags`

`tags.key` is the lower-case name, so capitals don't create duplicates. `template_tags.position` keeps the order the user typed. Unused tags are removed.

## Planned

This is a design, not a schema. Each table is added by the milestone that needs it.

```
categories 1─* activity_templates *─* tags
                    │ 1
                    │ * (optional; set to null if the template is deleted)
recurrence_series 1─* scheduled_activities 1─* checklist_items
                                           1─* reminders
assets *─* activity_templates / scheduled_activities
```

- **IDs** are UUIDs, so rows can be merged if sync is added.
- **Snapshots:** scheduling copies the title, Markdown and template revision into the activity.
- **Checklist items** are rows with permanent IDs, created with the snapshot. If the content is edited, items are rematched by section and text. IDs are never written into the Markdown.
- **Status** is `planned`, `in_progress`, `completed` or `skipped`. "Overdue" is calculated.
- **Recurrence** uses RFC 5545 RRULE strings. An occurrence is identified by its series and original start time, and becomes a row only when it is edited, started or needed for a reminder.

## Time

| What                                      | Stored as                                    |
| ----------------------------------------- | -------------------------------------------- |
| Planned start and end                     | Local wall-clock time plus an IANA time zone |
| Reminder time                             | UTC, derived from the above                  |
| Things that happened (completed, updated) | UTC milliseconds                             |

An activity belongs to its start date and is shown on every day it overlaps. The device's time zone is always read from the system; `Asia/Bangkok` is never hardcoded.
