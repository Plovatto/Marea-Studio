CREATE TABLE `app_secrets` (
	`site_id` text NOT NULL,
	`app_id` text NOT NULL,
	`environment` text NOT NULL,
	`ciphertext` text NOT NULL,
	`last4` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`site_id`, `app_id`),
	FOREIGN KEY (`site_id`) REFERENCES `sites`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "app_secrets_last4_check" CHECK(length("app_secrets"."last4") = 4),
	CONSTRAINT "app_secrets_cipher_check" CHECK("app_secrets"."ciphertext" glob 'v1.*.*'),
	CONSTRAINT "app_secrets_env_check" CHECK("app_secrets"."environment" in ('sandbox', 'production')),
	CONSTRAINT "app_secrets_app_check" CHECK(length("app_secrets"."app_id") between 1 and 32)
);
