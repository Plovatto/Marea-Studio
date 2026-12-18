CREATE TABLE `deleted_slugs` (
	`slug` text PRIMARY KEY NOT NULL,
	`site_id` text NOT NULL,
	`owner_user_id` text NOT NULL,
	`deleted_at` integer NOT NULL,
	`reserved_until` integer NOT NULL,
	CONSTRAINT "deleted_slugs_period_check" CHECK("deleted_slugs"."reserved_until" > "deleted_slugs"."deleted_at")
);
--> statement-breakpoint
CREATE INDEX `deleted_slugs_site_idx` ON `deleted_slugs` (`site_id`);--> statement-breakpoint
CREATE INDEX `deleted_slugs_reserved_idx` ON `deleted_slugs` (`reserved_until`);