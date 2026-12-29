CREATE INDEX IF NOT EXISTS `session_expires_idx` ON `session` (`expires_at`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `verification_expires_idx` ON `verification` (`expires_at`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `charges_site_due_idx` ON `charges` (`site_id`,"due_date" desc,`asaas_payment_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `subscribers_site_created_idx` ON `subscribers` (`site_id`,"created_at" desc,`id`);