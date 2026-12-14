CREATE TABLE `tag_suggestions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`question_id` text NOT NULL,
	`node_code` text NOT NULL,
	`role` text NOT NULL,
	`scope` text,
	`kb_version` text NOT NULL,
	`suggested_by` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`reviewed_by` text,
	`reviewed_at` text,
	`created_at` text,
	FOREIGN KEY (`question_id`) REFERENCES `questions`(`question_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`node_code`) REFERENCES `knowledge_nodes`(`node_code`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_ts_status` ON `tag_suggestions` (`status`);