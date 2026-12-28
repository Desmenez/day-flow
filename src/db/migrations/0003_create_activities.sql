CREATE TABLE `activities` (
	`id` text PRIMARY KEY NOT NULL,
	`template_id` text,
	`template_revision` integer NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`category_id` text NOT NULL,
	`icon` text,
	`color` text,
	`markdown` text NOT NULL,
	`duration_minutes` integer,
	`status` text NOT NULL,
	`started_at` integer,
	`finished_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`template_id`) REFERENCES `activity_templates`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `activities_template_id_index` ON `activities` (`template_id`);--> statement-breakpoint
CREATE INDEX `activities_status_index` ON `activities` (`status`);--> statement-breakpoint
CREATE TABLE `checklist_items` (
	`id` text PRIMARY KEY NOT NULL,
	`activity_id` text NOT NULL,
	`position` integer NOT NULL,
	`checked_at` integer,
	FOREIGN KEY (`activity_id`) REFERENCES `activities`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `checklist_items_activity_id_position_unique` ON `checklist_items` (`activity_id`,`position`);