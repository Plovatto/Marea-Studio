CREATE TABLE `ai_ledger` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` text NOT NULL,
	`day` text NOT NULL,
	`request_id` text NOT NULL,
	`action` text NOT NULL,
	`credits` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "ai_ledger_credits_check" CHECK("ai_ledger"."credits" between 1 and 100),
	CONSTRAINT "ai_ledger_request_check" CHECK(length("ai_ledger"."request_id") between 8 and 64),
	CONSTRAINT "ai_ledger_action_check" CHECK("ai_ledger"."action" in ('create_page', 'adjust')),
	CONSTRAINT "ai_ledger_day_check" CHECK("ai_ledger"."day" glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ai_ledger_request_unique` ON `ai_ledger` (`user_id`,`request_id`);--> statement-breakpoint
CREATE INDEX `ai_ledger_day_idx` ON `ai_ledger` (`user_id`,`day`);--> statement-breakpoint
CREATE TABLE `ai_quota_config` (
	`day` text PRIMARY KEY NOT NULL,
	`pool_credits` integer NOT NULL,
	`active_users` integer NOT NULL,
	`quota_per_user` integer NOT NULL,
	`computed_at` integer NOT NULL,
	CONSTRAINT "ai_quota_config_pool_check" CHECK("ai_quota_config"."pool_credits" >= 0),
	CONSTRAINT "ai_quota_config_users_check" CHECK("ai_quota_config"."active_users" >= 0),
	CONSTRAINT "ai_quota_config_quota_check" CHECK("ai_quota_config"."quota_per_user" between 1 and 1000)
);
--> statement-breakpoint
CREATE TABLE `ai_usage` (
	`user_id` text NOT NULL,
	`day` text NOT NULL,
	`credits_used` integer NOT NULL,
	PRIMARY KEY(`user_id`, `day`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "ai_usage_credits_check" CHECK("ai_usage"."credits_used" >= 0),
	CONSTRAINT "ai_usage_day_check" CHECK("ai_usage"."day" glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
);
--> statement-breakpoint
CREATE INDEX `ai_usage_day_idx` ON `ai_usage` (`day`);