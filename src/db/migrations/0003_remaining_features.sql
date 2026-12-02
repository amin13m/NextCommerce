CREATE TABLE `guest_carts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`token` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `guest_carts_token_unique` ON `guest_carts` (`token`);--> statement-breakpoint
CREATE TABLE `guest_cart_items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`guest_cart_id` integer NOT NULL,
	`product_id` integer NOT NULL,
	`variant_id` integer,
	`quantity` integer DEFAULT 1 NOT NULL,
	FOREIGN KEY (`guest_cart_id`) REFERENCES `guest_carts`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`variant_id`) REFERENCES `product_variants`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `guest_cart_items_cart_idx` ON `guest_cart_items` (`guest_cart_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `guest_cart_items_base_unique` ON `guest_cart_items` (`guest_cart_id`,`product_id`) WHERE "guest_cart_items"."variant_id" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `guest_cart_items_variant_unique` ON `guest_cart_items` (`guest_cart_id`,`product_id`,`variant_id`) WHERE "guest_cart_items"."variant_id" IS NOT NULL;--> statement-breakpoint
CREATE TABLE `order_status_history` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`order_id` integer NOT NULL,
	`from_status` text,
	`to_status` text NOT NULL,
	`changed_by` integer,
	`note` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`changed_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `order_status_history_order_idx` ON `order_status_history` (`order_id`);--> statement-breakpoint
ALTER TABLE `order_items` ADD `variant_id` integer REFERENCES product_variants(id);--> statement-breakpoint
ALTER TABLE `orders` ADD `payment_method` text DEFAULT 'cod' NOT NULL;--> statement-breakpoint
ALTER TABLE `orders` ADD `stock_reserved` integer DEFAULT false NOT NULL;--> statement-breakpoint
-- SQLite cannot add a column with a non-constant default, so the payments
-- table is rebuilt to add the new metadata columns without losing records.
CREATE TABLE `__new_payments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`order_id` integer NOT NULL,
	`amount` integer NOT NULL,
	`gateway` text NOT NULL,
	`status` text DEFAULT 'pending',
	`authority` text,
	`transaction_id` text,
	`response_code` text,
	`metadata` text,
	`expires_at` integer,
	`verified_at` integer,
	`refunded_at` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_payments` (
	`id`, `order_id`, `amount`, `gateway`, `status`, `authority`, `created_at`
)
SELECT
	`id`, `order_id`, `amount`, `gateway`, `status`, `authority`, unixepoch()
FROM `payments`;
--> statement-breakpoint
DROP TABLE `payments`;
--> statement-breakpoint
ALTER TABLE `__new_payments` RENAME TO `payments`;
--> statement-breakpoint
CREATE INDEX `payments_order_idx` ON `payments` (`order_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `payments_authority_unique` ON `payments` (`authority`);--> statement-breakpoint
CREATE TABLE `payment_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`payment_id` integer NOT NULL,
	`type` text NOT NULL,
	`message` text,
	`response_code` text,
	`metadata` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`payment_id`) REFERENCES `payments`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `payment_events_payment_idx` ON `payment_events` (`payment_id`);--> statement-breakpoint
ALTER TABLE `users` ADD `avatar_media_id` integer REFERENCES media(id);--> statement-breakpoint
-- Backfill the initial status entry for existing orders so the customer
-- timeline is complete without inventing any new status transitions.
INSERT INTO `order_status_history` (`order_id`, `from_status`, `to_status`, `note`, `created_at`)
SELECT `id`, NULL, COALESCE(`status`, 'pending'), 'Initial status (migration)', COALESCE(`created_at`, unixepoch())
FROM `orders`;
