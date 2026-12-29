ALTER TABLE `activities` ADD `is_event` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `recurrence_parts` ADD `is_event` integer DEFAULT false NOT NULL;--> statement-breakpoint
-- Until now, only a trip had its name in Calendar. It keeps it.
UPDATE `activities` SET `is_event` = 1 WHERE strftime('%s', `planned_end`) - strftime('%s', `planned_start`) >= 86400;
