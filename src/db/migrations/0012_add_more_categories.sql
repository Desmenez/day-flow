ALTER TABLE `activities` ADD `more_categories` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `recurrence_parts` ADD `more_categories` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `activity_templates` ADD `more_categories` text DEFAULT '' NOT NULL;