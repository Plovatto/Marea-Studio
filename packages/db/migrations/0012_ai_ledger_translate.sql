PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_ai_ledger` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` text NOT NULL,
	`day` text NOT NULL,
	`request_id` text NOT NULL,
	`action` text NOT NULL,
	`credits` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "ai_ledger_credits_check" CHECK("__new_ai_ledger"."credits" between 1 and 100),
	CONSTRAINT "ai_ledger_request_check" CHECK(length("__new_ai_ledger"."request_id") between 8 and 64),
	CONSTRAINT "ai_ledger_action_check" CHECK("__new_ai_ledger"."action" in ('create_page', 'adjust', 'translate')),
	CONSTRAINT "ai_ledger_day_check" CHECK("__new_ai_ledger"."day" glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
);
--> statement-breakpoint
INSERT INTO `__new_ai_ledger`("id", "user_id", "day", "request_id", "action", "credits", "created_at") SELECT "id", "user_id", "day", "request_id", "action", "credits", "created_at" FROM `ai_ledger`;--> statement-breakpoint
DROP TABLE `ai_ledger`;--> statement-breakpoint
ALTER TABLE `__new_ai_ledger` RENAME TO `ai_ledger`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `ai_ledger_request_unique` ON `ai_ledger` (`user_id`,`request_id`);--> statement-breakpoint
CREATE INDEX `ai_ledger_day_idx` ON `ai_ledger` (`user_id`,`day`);