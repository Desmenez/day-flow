# Data model

## Implemented

### `app_settings`

| Column       | Type              | Notes                                                           |
| ------------ | ----------------- | --------------------------------------------------------------- |
| `key`        | text, primary key | Currently only `theme`                                          |
| `value`      | text              | Validated when read; an unknown value falls back to the default |
| `updated_at` | integer           | UTC milliseconds                                                |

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
