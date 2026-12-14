CREATE TABLE `knowledge_snapshots` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`kb_version` text NOT NULL,
	`snapshot` text NOT NULL,
	`created_at` text
);
