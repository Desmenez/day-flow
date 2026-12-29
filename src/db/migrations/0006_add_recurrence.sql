CREATE TABLE `recurrence_parts` (
	`id` text PRIMARY KEY NOT NULL,
	`series_id` text NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text,
	`rule` text NOT NULL,
	`start_time` text NOT NULL,
	`length_minutes` integer NOT NULL,
	`time_zone` text NOT NULL,
	`reminder_minutes` integer,
	`template_id` text,
	`template_revision` integer NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`category_id` text NOT NULL,
	`icon` text,
	`color` text,
	`markdown` text NOT NULL,
	`duration_minutes` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`series_id`) REFERENCES `recurrence_series`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`template_id`) REFERENCES `activity_templates`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `recurrence_parts_series_id_index` ON `recurrence_parts` (`series_id`);--> statement-breakpoint
CREATE TABLE `recurrence_removed_dates` (
	`series_id` text NOT NULL,
	`date` text NOT NULL,
	PRIMARY KEY(`series_id`, `date`),
	FOREIGN KEY (`series_id`) REFERENCES `recurrence_series`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `recurrence_series` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `activities` ADD `series_id` text REFERENCES `recurrence_series`(`id`) ON DELETE set null;--> statement-breakpoint
ALTER TABLE `activities` ADD `occurrence_date` text;--> statement-breakpoint
CREATE UNIQUE INDEX `activities_series_id_occurrence_date_unique` ON `activities` (`series_id`,`occurrence_date`);