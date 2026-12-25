CREATE TABLE `testimonial_submissions` (
	`id` text NOT NULL,
	`site_id` text NOT NULL,
	`request_id` text NOT NULL,
	`status` text NOT NULL,
	`author` text NOT NULL,
	`role` text NOT NULL,
	`text` text NOT NULL,
	`show_name` integer NOT NULL,
	`lang` text NOT NULL,
	`consent_version` text NOT NULL,
	`consent_text` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`site_id`, `id`),
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "testimonial_submissions_status_check" CHECK("testimonial_submissions"."status" in ('pending', 'approved', 'refused')),
	CONSTRAINT "testimonial_submissions_request_check" CHECK(length("testimonial_submissions"."request_id") between 16 and 64),
	CONSTRAINT "testimonial_submissions_author_check" CHECK(length("testimonial_submissions"."author") between 1 and 80),
	CONSTRAINT "testimonial_submissions_role_check" CHECK(length("testimonial_submissions"."role") between 0 and 80),
	CONSTRAINT "testimonial_submissions_text_check" CHECK(length("testimonial_submissions"."text") between 1 and 600),
	CONSTRAINT "testimonial_submissions_show_name_check" CHECK("testimonial_submissions"."show_name" in (0, 1)),
	CONSTRAINT "testimonial_submissions_lang_check" CHECK(length("testimonial_submissions"."lang") between 2 and 7),
	CONSTRAINT "testimonial_submissions_version_check" CHECK(length("testimonial_submissions"."consent_version") = 16),
	CONSTRAINT "testimonial_submissions_consent_check" CHECK(length("testimonial_submissions"."consent_text") between 1 and 300)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `testimonial_submissions_request_unique` ON `testimonial_submissions` (`site_id`,`request_id`);--> statement-breakpoint
CREATE INDEX `testimonial_submissions_status_idx` ON `testimonial_submissions` (`site_id`,`status`,`id`);