CREATE TABLE `photos` (
	`id` text PRIMARY KEY NOT NULL,
	`data` blob NOT NULL,
	`width` integer NOT NULL,
	`height` integer NOT NULL,
	`added_at` integer NOT NULL
);
