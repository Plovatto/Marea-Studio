CREATE TABLE `form_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`site_id` text NOT NULL,
	`request_id` text NOT NULL,
	`status` text NOT NULL,
	`answers` text NOT NULL,
	`size` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "form_messages_status_check" CHECK("form_messages"."status" in ('new', 'read', 'handled')),
	CONSTRAINT "form_messages_request_check" CHECK(length("form_messages"."request_id") between 16 and 64),
	CONSTRAINT "form_messages_size_check" CHECK("form_messages"."size" between 2 and 8192)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `form_messages_request_unique` ON `form_messages` (`site_id`,`request_id`);--> statement-breakpoint
CREATE INDEX `form_messages_site_idx` ON `form_messages` (`site_id`,`id`);--> statement-breakpoint
CREATE TABLE `site_notices` (
	`site_id` text NOT NULL,
	`day` text NOT NULL,
	`sent_at` integer,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`site_id`, `day`),
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "site_notices_day_check" CHECK("site_notices"."day" glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
);
--> statement-breakpoint
CREATE INDEX `site_notices_day_idx` ON `site_notices` (`day`);