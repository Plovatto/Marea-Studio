ALTER TABLE `ai_page_runs` ADD `action` text DEFAULT 'create_page' NOT NULL CHECK (`action` in ('create_page', 'adjust'));--> statement-breakpoint
ALTER TABLE `ai_page_runs` ADD `result` text CHECK (`result` is null or length(`result`) <= 32768);
