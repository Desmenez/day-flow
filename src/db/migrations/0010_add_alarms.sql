ALTER TABLE `activities` ADD `is_alarm` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `recurrence_parts` ADD `is_alarm` integer DEFAULT false NOT NULL;