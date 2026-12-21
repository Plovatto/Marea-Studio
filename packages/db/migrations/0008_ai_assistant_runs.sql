ALTER TABLE `ai_page_runs` ADD `action` text DEFAULT 'create_page' NOT NULL CONSTRAINT `ai_page_runs_action_check` CHECK (`action` in ('create_page', 'adjust'));--> statement-breakpoint
ALTER TABLE `ai_page_runs` ADD `result` text CONSTRAINT `ai_page_runs_result_check` CHECK (`result` is null or length(`result`) <= 32768);
