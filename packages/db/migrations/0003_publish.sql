CREATE TABLE `kv_writes` (
	`day` text PRIMARY KEY NOT NULL,
	`count` integer NOT NULL,
	CONSTRAINT "kv_writes_count_check" CHECK("kv_writes"."count" > 0)
);
--> statement-breakpoint
ALTER TABLE `site_versions` ADD `content_hash` text DEFAULT '' NOT NULL;