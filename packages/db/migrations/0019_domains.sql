CREATE TABLE `domains` (
	`id` text PRIMARY KEY NOT NULL,
	`site_id` text NOT NULL,
	`hostname` text NOT NULL,
	`state` text NOT NULL,
	`reason` text,
	`provider_id` text,
	`challenge` text NOT NULL,
	`verified_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`checked_at` integer,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "domains_state_check" CHECK("domains"."state" in ('pending', 'active', 'error')),
	CONSTRAINT "domains_reason_check" CHECK(("domains"."state" = 'error' and "domains"."reason" is not null and "domains"."reason" in ('dns', 'ssl', 'provider')) or ("domains"."state" <> 'error' and "domains"."reason" is null)),
	CONSTRAINT "domains_challenge_check" CHECK(length("domains"."challenge") between 16 and 64),
	CONSTRAINT "domains_active_check" CHECK("domains"."state" <> 'active' or "domains"."verified_at" is not null),
	CONSTRAINT "domains_hostname_check" CHECK("domains"."hostname" = lower("domains"."hostname") and length("domains"."hostname") between 4 and 236)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `domains_hostname_proved_unique` ON `domains` (`hostname`) WHERE verified_at is not null;--> statement-breakpoint
CREATE UNIQUE INDEX `domains_site_hostname_unique` ON `domains` (`site_id`,`hostname`);--> statement-breakpoint
CREATE INDEX `domains_hostname_idx` ON `domains` (`hostname`);--> statement-breakpoint
CREATE INDEX `domains_check_idx` ON `domains` (`checked_at`);