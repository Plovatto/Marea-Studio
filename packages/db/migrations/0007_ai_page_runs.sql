CREATE TABLE `ai_page_runs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` text NOT NULL,
	`request_id` text NOT NULL,
	`site_id` text NOT NULL,
	`day` text NOT NULL,
	`status` text NOT NULL,
	`error` text,
	`charged` integer NOT NULL,
	`refunded` integer NOT NULL,
	`started_at` integer NOT NULL,
	`finished_at` integer,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "ai_page_runs_status_check" CHECK("ai_page_runs"."status" in ('running', 'created', 'failed')),
	CONSTRAINT "ai_page_runs_charged_check" CHECK("ai_page_runs"."charged" between 0 and 100),
	CONSTRAINT "ai_page_runs_refunded_check" CHECK("ai_page_runs"."refunded" in (0, 1)),
	CONSTRAINT "ai_page_runs_request_check" CHECK(length("ai_page_runs"."request_id") between 8 and 64),
	CONSTRAINT "ai_page_runs_error_check" CHECK(("ai_page_runs"."status" = 'failed') = ("ai_page_runs"."error" is not null)),
	CONSTRAINT "ai_page_runs_day_check" CHECK("ai_page_runs"."day" glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ai_page_runs_request_unique` ON `ai_page_runs` (`user_id`,`request_id`);--> statement-breakpoint
CREATE INDEX `ai_page_runs_user_idx` ON `ai_page_runs` (`user_id`,`status`,`started_at`);