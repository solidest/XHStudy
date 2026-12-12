DROP INDEX `idx_tags_primary_unique`;--> statement-breakpoint
CREATE UNIQUE INDEX `idx_tags_primary_unique` ON `question_tags` (`question_id`) WHERE "question_tags"."role" = 'primary';