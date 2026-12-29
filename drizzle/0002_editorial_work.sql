CREATE TABLE `editorial_work` (
 `key` text PRIMARY KEY NOT NULL,
 `kind` text NOT NULL,
 `payload` text NOT NULL,
 `updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `editorial_work_kind_idx` ON `editorial_work` (`kind`);
