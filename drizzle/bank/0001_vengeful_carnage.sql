PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_questions` (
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
	`ability_level` text,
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
INSERT INTO `__new_questions`("question_id", "year", "paper_type", "main_question_no", "sub_question_no", "question_type", "score", "stem", "options_json", "answer", "analysis", "pitfall", "is_open", "rubric", "ability_level", "scene_theme", "region_scope", "region_name", "figure_type", "figure_missing", "source_ref", "difficulty_manual", "difficulty_system", "difficulty_calc_at") SELECT "question_id", "year", "paper_type", "main_question_no", "sub_question_no", "question_type", "score", "stem", "options_json", "answer", "analysis", "pitfall", "is_open", "rubric", "ability_level", "scene_theme", "region_scope", "region_name", "figure_type", "figure_missing", "source_ref", "difficulty_manual", "difficulty_system", "difficulty_calc_at" FROM `questions`;--> statement-breakpoint
DROP TABLE `questions`;--> statement-breakpoint
ALTER TABLE `__new_questions` RENAME TO `questions`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `idx_questions_year` ON `questions` (`year`);--> statement-breakpoint
CREATE INDEX `idx_questions_paper_type` ON `questions` (`paper_type`);--> statement-breakpoint
CREATE INDEX `idx_questions_type` ON `questions` (`question_type`);--> statement-breakpoint
CREATE INDEX `idx_questions_ability` ON `questions` (`ability_level`);