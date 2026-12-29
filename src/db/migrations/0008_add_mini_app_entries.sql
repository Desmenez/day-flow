CREATE TABLE `mini_app_entries` (
	`owner_id` text NOT NULL,
	`date` text NOT NULL,
	`mini_app` text NOT NULL,
	`data` text NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`owner_id`, `date`, `mini_app`)
);
