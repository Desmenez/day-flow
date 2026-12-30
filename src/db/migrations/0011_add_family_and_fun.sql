UPDATE `categories` SET `sort_order` = `sort_order` + 2 WHERE `id` IN ('household', 'other');
--> statement-breakpoint
INSERT INTO `categories` (`id`, `icon`, `color`, `sort_order`) VALUES
	('family-friends', 'people-outline', 'category-family-friends', 8),
	('fun', 'game-controller-outline', 'category-fun', 9);
