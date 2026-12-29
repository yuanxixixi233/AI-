CREATE TABLE `study_items` (
 `user_id` text NOT NULL,
 `key` text NOT NULL,
 `kind` text NOT NULL,
 `article_id` text NOT NULL DEFAULT '',
 `payload` text NOT NULL,
 `updated_at` text NOT NULL,
 PRIMARY KEY (`user_id`,`key`)
);
--> statement-breakpoint
CREATE INDEX `study_items_user_kind_idx` ON `study_items` (`user_id`,`kind`);
--> statement-breakpoint
CREATE TABLE `reading_ticks` (
 `user_id` text NOT NULL,
 `bucket` integer NOT NULL,
 `day` text NOT NULL,
 `seconds` real NOT NULL,
 PRIMARY KEY (`user_id`,`bucket`)
);
--> statement-breakpoint
CREATE INDEX `reading_ticks_user_day_idx` ON `reading_ticks` (`user_id`,`day`);
