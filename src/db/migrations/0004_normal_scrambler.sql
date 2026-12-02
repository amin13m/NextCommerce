CREATE TABLE `admin_log_cleanups` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`admin_id` integer NOT NULL,
	`cutoff_at` integer NOT NULL,
	`deleted_count` integer DEFAULT 0 NOT NULL,
	`note` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`admin_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `admin_log_cleanups_admin_idx` ON `admin_log_cleanups` (`admin_id`);--> statement-breakpoint
CREATE INDEX `admin_log_cleanups_created_idx` ON `admin_log_cleanups` (`created_at`);--> statement-breakpoint
ALTER TABLE `admin_logs` ADD `metadata` text;--> statement-breakpoint
ALTER TABLE `order_status_history` ADD `event_type` text DEFAULT 'status_change' NOT NULL;--> statement-breakpoint
ALTER TABLE `orders` ADD `customer_confirmed_at` integer;--> statement-breakpoint
ALTER TABLE `orders` ADD `customer_confirmed_by` integer REFERENCES users(id);--> statement-breakpoint
ALTER TABLE `payments` ADD `collected_at` integer;--> statement-breakpoint
ALTER TABLE `payments` ADD `collected_by` integer REFERENCES users(id);