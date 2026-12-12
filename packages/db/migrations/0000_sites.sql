CREATE TABLE `site_drafts` (
	`site_id` text PRIMARY KEY NOT NULL,
	`json` text NOT NULL,
	`rev` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "site_drafts_rev_check" CHECK("site_drafts"."rev" >= 1),
	CONSTRAINT "site_drafts_size_check" CHECK(length(cast("site_drafts"."json" as blob)) <= 262144),
	CONSTRAINT "site_drafts_json_check" CHECK(json_valid("site_drafts"."json"))
);
--> statement-breakpoint
CREATE TABLE `site_slugs` (
	`slug` text PRIMARY KEY NOT NULL,
	`site_id` text NOT NULL,
	`kind` text NOT NULL,
	`released_at` integer,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "site_slugs_kind_check" CHECK(("site_slugs"."kind" = 'current' and "site_slugs"."released_at" is null) or ("site_slugs"."kind" = 'previous' and "site_slugs"."released_at" is not null))
);
--> statement-breakpoint
CREATE INDEX `site_slugs_site_idx` ON `site_slugs` (`site_id`);--> statement-breakpoint
CREATE INDEX `site_slugs_released_idx` ON `site_slugs` (`released_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `site_slugs_one_current` ON `site_slugs` (`site_id`) WHERE kind = 'current';--> statement-breakpoint
CREATE TABLE `site_versions` (
	`site_id` text NOT NULL,
	`version` integer NOT NULL,
	`r2_prefix` text NOT NULL,
	`published_at` integer NOT NULL,
	`published_by` text NOT NULL,
	`draft_rev` integer NOT NULL,
	`state` text NOT NULL,
	PRIMARY KEY(`site_id`, `version`),
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`published_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "site_versions_number_check" CHECK("site_versions"."version" >= 1 and "site_versions"."draft_rev" >= 1),
	CONSTRAINT "site_versions_state_check" CHECK("site_versions"."state" in ('pending', 'live')),
	CONSTRAINT "site_versions_prefix_check" CHECK("site_versions"."r2_prefix" = 'sites/' || "site_versions"."site_id" || '/v' || "site_versions"."version" || '/')
);
--> statement-breakpoint
CREATE UNIQUE INDEX `site_versions_draft_rev_unique` ON `site_versions` (`site_id`,`draft_rev`);--> statement-breakpoint
CREATE TABLE `sites` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_user_id` text NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`status` text NOT NULL,
	`created_at` integer NOT NULL,
	`slug_changed_at` integer,
	FOREIGN KEY (`owner_user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "sites_status_check" CHECK("sites"."status" in ('draft', 'published')),
	CONSTRAINT "sites_slug_check" CHECK(length("sites"."slug") between 3 and 32 and "sites"."slug" not glob '*[^a-z0-9-]*' and "sites"."slug" not like '-%' and "sites"."slug" not like '%-' and instr("sites"."slug", '--') = 0),
	CONSTRAINT "sites_name_check" CHECK(length(trim("sites"."name")) between 1 and 60)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sites_slug_unique` ON `sites` (`slug`);--> statement-breakpoint
CREATE INDEX `sites_owner_idx` ON `sites` (`owner_user_id`);--> statement-breakpoint
CREATE TABLE `user` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`email_verified` integer DEFAULT false NOT NULL,
	`image` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_email_unique` ON `user` (`email`);