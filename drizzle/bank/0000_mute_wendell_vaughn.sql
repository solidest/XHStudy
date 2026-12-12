CREATE TABLE `audit_log` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`actor_id` text,
	`action` text NOT NULL,
	`target` text,
	`detail` text,
	`created_at` text
);
--> statement-breakpoint
CREATE INDEX `idx_audit_actor` ON `audit_log` (`actor_id`);--> statement-breakpoint
CREATE INDEX `idx_audit_created` ON `audit_log` (`created_at`);--> statement-breakpoint
CREATE TABLE `exam_points` (
	`point_code` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`module_code` text NOT NULL,
	`parent_code` text,
	`description` text,
	FOREIGN KEY (`parent_code`) REFERENCES `exam_points`(`point_code`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_points_module` ON `exam_points` (`module_code`);--> statement-breakpoint
CREATE TABLE `figures` (
	`figure_id` text PRIMARY KEY NOT NULL,
	`question_id` text NOT NULL,
	`path` text NOT NULL,
	`width` integer,
	`height` integer,
	`caption` text,
	FOREIGN KEY (`question_id`) REFERENCES `questions`(`question_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_figures_question` ON `figures` (`question_id`);--> statement-breakpoint
CREATE TABLE `knowledge_nodes` (
	`node_code` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`level` integer NOT NULL,
	`parent_code` text,
	`module_code` text NOT NULL,
	`description` text,
	`sort` integer,
	`is_taggable` integer DEFAULT 1,
	FOREIGN KEY (`parent_code`) REFERENCES `knowledge_nodes`(`node_code`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_nodes_parent` ON `knowledge_nodes` (`parent_code`);--> statement-breakpoint
CREATE INDEX `idx_nodes_module` ON `knowledge_nodes` (`module_code`);--> statement-breakpoint
CREATE TABLE `node_aliases` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`node_code` text NOT NULL,
	`alias` text NOT NULL,
	`source` text,
	FOREIGN KEY (`node_code`) REFERENCES `knowledge_nodes`(`node_code`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_aliases_unique` ON `node_aliases` (`node_code`,`alias`);--> statement-breakpoint
CREATE TABLE `question_groups` (
	`group_id` text PRIMARY KEY NOT NULL,
	`year` integer,
	`material` text,
	`member_ids` text
);
--> statement-breakpoint
CREATE TABLE `question_points` (
	`question_id` text NOT NULL,
	`point_code` text NOT NULL,
	PRIMARY KEY(`question_id`, `point_code`),
	FOREIGN KEY (`question_id`) REFERENCES `questions`(`question_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`point_code`) REFERENCES `exam_points`(`point_code`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `question_tags` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`question_id` text NOT NULL,
	`node_code` text NOT NULL,
	`role` text NOT NULL,
	`scope` text,
	`kb_version` text NOT NULL,
	`tagged_by` text,
	`tagged_at` text,
	FOREIGN KEY (`question_id`) REFERENCES `questions`(`question_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`node_code`) REFERENCES `knowledge_nodes`(`node_code`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_tags_question` ON `question_tags` (`question_id`);--> statement-breakpoint
CREATE INDEX `idx_tags_node` ON `question_tags` (`node_code`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_tags_primary_unique` ON `question_tags` (`question_id`,`role`);--> statement-breakpoint
CREATE TABLE `questions` (
	`question_id` text PRIMARY KEY NOT NULL,
	`year` integer NOT NULL,
	`paper_type` text NOT NULL,
	`main_question_no` integer,
	`sub_question_no` text,
	`question_type` text NOT NULL,
	`score` real NOT NULL,
	`stem` text NOT NULL,
	`options_json` text,
	`answer` text,
	`analysis` text,
	`pitfall` text,
	`is_open` integer DEFAULT 0,
	`rubric` text,
	`ability_level` text NOT NULL,
	`scene_theme` text,
	`region_scope` text,
	`region_name` text,
	`figure_type` text,
	`figure_missing` integer DEFAULT 0,
	`source_ref` text,
	`difficulty_manual` text,
	`difficulty_system` real,
	`difficulty_calc_at` text
);
--> statement-breakpoint
CREATE INDEX `idx_questions_year` ON `questions` (`year`);--> statement-breakpoint
CREATE INDEX `idx_questions_paper_type` ON `questions` (`paper_type`);--> statement-breakpoint
CREATE INDEX `idx_questions_type` ON `questions` (`question_type`);--> statement-breakpoint
CREATE INDEX `idx_questions_ability` ON `questions` (`ability_level`);--> statement-breakpoint
CREATE TABLE `tutorials` (
	`tutorial_id` text PRIMARY KEY NOT NULL,
	`node_code` text NOT NULL,
	`title` text,
	`content` text,
	`source` text,
	`version` text,
	FOREIGN KEY (`node_code`) REFERENCES `knowledge_nodes`(`node_code`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_tutorials_node` ON `tutorials` (`node_code`);