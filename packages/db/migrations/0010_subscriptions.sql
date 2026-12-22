CREATE TABLE `charges` (
	`site_id` text NOT NULL,
	`asaas_payment_id` text NOT NULL,
	`subscriber_id` text NOT NULL,
	`status` text NOT NULL,
	`amount_minor` integer NOT NULL,
	`due_date` text NOT NULL,
	`event_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`site_id`, `asaas_payment_id`),
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`subscriber_id`) REFERENCES `subscribers`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "charges_status_check" CHECK("charges"."status" in ('pending', 'paid', 'overdue', 'refunded', 'canceled')),
	CONSTRAINT "charges_amount_check" CHECK("charges"."amount_minor" between 0 and 1200000000),
	CONSTRAINT "charges_due_check" CHECK("charges"."due_date" glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
);
--> statement-breakpoint
CREATE INDEX `charges_subscriber_idx` ON `charges` (`subscriber_id`);--> statement-breakpoint
CREATE TABLE `subscribers` (
	`id` text PRIMARY KEY NOT NULL,
	`site_id` text NOT NULL,
	`plan_id` text NOT NULL,
	`cycle` text NOT NULL,
	`amount_minor` integer NOT NULL,
	`currency` text NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`status` text NOT NULL,
	`status_at` integer NOT NULL,
	`asaas_customer_id` text,
	`asaas_subscription_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "subscribers_status_check" CHECK("subscribers"."status" in ('pending', 'trial', 'active', 'past_due', 'canceled')),
	CONSTRAINT "subscribers_cycle_check" CHECK("subscribers"."cycle" in ('month', 'year')),
	CONSTRAINT "subscribers_currency_check" CHECK("subscribers"."currency" = 'BRL'),
	CONSTRAINT "subscribers_amount_check" CHECK("subscribers"."amount_minor" between 1 and 1200000000),
	CONSTRAINT "subscribers_name_check" CHECK(length("subscribers"."name") between 1 and 100),
	CONSTRAINT "subscribers_email_check" CHECK(length("subscribers"."email") between 3 and 254)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `subscribers_open_email_unique` ON `subscribers` (`site_id`,`email`) WHERE "subscribers"."status" <> 'canceled';--> statement-breakpoint
CREATE UNIQUE INDEX `subscribers_asaas_unique` ON `subscribers` (`site_id`,`asaas_subscription_id`);