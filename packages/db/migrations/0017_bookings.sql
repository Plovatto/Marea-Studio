CREATE TABLE `booking_slots` (
	`site_id` text NOT NULL,
	`time` integer NOT NULL,
	`booking_id` text NOT NULL,
	PRIMARY KEY(`site_id`, `time`),
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`booking_id`) REFERENCES `bookings`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "booking_slots_time_check" CHECK("booking_slots"."time" % 900000 = 0)
) WITHOUT ROWID;
--> statement-breakpoint
CREATE INDEX `booking_slots_booking_idx` ON `booking_slots` (`booking_id`);--> statement-breakpoint
CREATE TABLE `bookings` (
	`id` text PRIMARY KEY NOT NULL,
	`site_id` text NOT NULL,
	`request_id` text NOT NULL,
	`service_id` text NOT NULL,
	`service_name` text NOT NULL,
	`minutes` integer NOT NULL,
	`start_at` integer NOT NULL,
	`status` text NOT NULL,
	`name` text NOT NULL,
	`phone` text NOT NULL,
	`email` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "bookings_status_check" CHECK("bookings"."status" in ('pending', 'confirmed', 'declined', 'canceled', 'expired')),
	CONSTRAINT "bookings_request_check" CHECK(length("bookings"."request_id") between 16 and 64),
	CONSTRAINT "bookings_minutes_check" CHECK("bookings"."minutes" > 0 and "bookings"."minutes" % 15 = 0),
	CONSTRAINT "bookings_start_check" CHECK("bookings"."start_at" % 900000 = 0),
	CONSTRAINT "bookings_name_check" CHECK(length("bookings"."name") between 1 and 80),
	CONSTRAINT "bookings_contact_check" CHECK("bookings"."phone" <> '' or "bookings"."email" <> '')
);
--> statement-breakpoint
CREATE UNIQUE INDEX `bookings_request_unique` ON `bookings` (`site_id`,`request_id`);--> statement-breakpoint
CREATE INDEX `bookings_site_start_idx` ON `bookings` (`site_id`,`start_at`);--> statement-breakpoint
CREATE INDEX `bookings_start_idx` ON `bookings` (`start_at`);--> statement-breakpoint
CREATE INDEX `bookings_pending_idx` ON `bookings` (`created_at`) WHERE status = 'pending';