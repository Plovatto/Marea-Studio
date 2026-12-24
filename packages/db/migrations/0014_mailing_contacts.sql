CREATE TABLE `mailing_contacts` (
	`id` text NOT NULL,
	`site_id` text NOT NULL,
	`request_id` text NOT NULL,
	`email` text NOT NULL,
	`consent_text` text NOT NULL,
	`consent_version` text NOT NULL,
	`consented_at` integer NOT NULL,
	PRIMARY KEY(`site_id`, `id`),
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "mailing_contacts_email_check" CHECK(length("mailing_contacts"."email") between 3 and 254),
	CONSTRAINT "mailing_contacts_lower_check" CHECK("mailing_contacts"."email" = lower("mailing_contacts"."email")),
	CONSTRAINT "mailing_contacts_request_check" CHECK(length("mailing_contacts"."request_id") between 16 and 64),
	CONSTRAINT "mailing_contacts_consent_check" CHECK(length("mailing_contacts"."consent_text") between 1 and 300),
	CONSTRAINT "mailing_contacts_version_check" CHECK(length("mailing_contacts"."consent_version") = 16)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `mailing_contacts_email_unique` ON `mailing_contacts` (`site_id`,`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `mailing_contacts_request_unique` ON `mailing_contacts` (`site_id`,`request_id`);