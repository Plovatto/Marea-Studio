CREATE TABLE `site_stats_daily` (
	`site_id` text NOT NULL,
	`day` text NOT NULL,
	`kind` text NOT NULL,
	`target` text NOT NULL,
	`count` integer NOT NULL,
	PRIMARY KEY(`site_id`, `day`, `kind`, `target`),
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "site_stats_daily_kind_check" CHECK("site_stats_daily"."kind" in ('visit', 'click')),
	CONSTRAINT "site_stats_daily_day_check" CHECK(length("site_stats_daily"."day") = 10),
	CONSTRAINT "site_stats_daily_target_check" CHECK(length("site_stats_daily"."target") <= 40),
	CONSTRAINT "site_stats_daily_visit_target_check" CHECK("site_stats_daily"."kind" <> 'visit' or "site_stats_daily"."target" = ''),
	CONSTRAINT "site_stats_daily_count_check" CHECK("site_stats_daily"."count" >= 1)
) WITHOUT ROWID;
--> statement-breakpoint
CREATE INDEX `site_stats_daily_day_idx` ON `site_stats_daily` (`day`);