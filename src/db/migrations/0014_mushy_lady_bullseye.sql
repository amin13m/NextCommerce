PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_coupons` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`code` text NOT NULL,
	`description` text,
	`percent` integer DEFAULT 0 NOT NULL,
	`fixed_amount` integer DEFAULT 0 NOT NULL,
	`max_discount_amount` integer,
	`min_order_amount` integer DEFAULT 0 NOT NULL,
	`max_usage` integer,
	`per_user_limit` integer DEFAULT 1 NOT NULL,
	`used_count` integer DEFAULT 0 NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`starts_at` integer,
	`expires_at` integer,
	`created_by` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
INSERT INTO `__new_coupons`("id", "code", "description", "percent", "fixed_amount", "max_discount_amount", "min_order_amount", "max_usage", "per_user_limit", "used_count", "is_active", "starts_at", "expires_at", "created_by", "created_at", "updated_at") SELECT "id", "code", "description", "percent", 0, NULL, "min_order_amount", "max_usage", "per_user_limit", "used_count", "is_active", "starts_at", "expires_at", "created_by", "created_at", "updated_at" FROM `coupons`;--> statement-breakpoint
DROP TABLE `coupons`;--> statement-breakpoint
ALTER TABLE `__new_coupons` RENAME TO `coupons`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `coupons_code_unique` ON `coupons` (`code`);--> statement-breakpoint
CREATE INDEX `coupons_active_idx` ON `coupons` (`is_active`);--> statement-breakpoint
CREATE INDEX `coupons_expires_idx` ON `coupons` (`expires_at`);