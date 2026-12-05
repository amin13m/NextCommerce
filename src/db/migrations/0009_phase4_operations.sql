CREATE TABLE `fulfillment_history` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`fulfillment_id` integer NOT NULL,
	`event_type` text NOT NULL,
	`from_status` text,
	`to_status` text,
	`actor_id` integer,
	`note` text,
	`metadata` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`fulfillment_id`) REFERENCES `fulfillments`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `fulfillment_history_fulfillment_idx` ON `fulfillment_history` (`fulfillment_id`);--> statement-breakpoint
CREATE INDEX `fulfillment_history_created_idx` ON `fulfillment_history` (`created_at`);--> statement-breakpoint
CREATE TABLE `fulfillments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`order_id` integer NOT NULL,
	`warehouse_id` integer,
	`status` text DEFAULT 'pending_review' NOT NULL,
	`assigned_user_id` integer,
	`courier_id` integer,
	`courier_name` text,
	`courier_phone` text,
	`tracking_code` text,
	`failure_reason` text,
	`exception_note` text,
	`proof_of_delivery` text,
	`notes` text,
	`version` integer DEFAULT 0 NOT NULL,
	`assigned_at` integer,
	`picking_started_at` integer,
	`picked_at` integer,
	`packed_at` integer,
	`ready_at` integer,
	`courier_assigned_at` integer,
	`picked_up_at` integer,
	`delivered_at` integer,
	`failed_at` integer,
	`canceled_at` integer,
	`created_by` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`assigned_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`courier_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `fulfillments_order_unique` ON `fulfillments` (`order_id`);--> statement-breakpoint
CREATE INDEX `fulfillments_status_idx` ON `fulfillments` (`status`);--> statement-breakpoint
CREATE INDEX `fulfillments_warehouse_idx` ON `fulfillments` (`warehouse_id`);--> statement-breakpoint
CREATE INDEX `fulfillments_assigned_idx` ON `fulfillments` (`assigned_user_id`);--> statement-breakpoint
CREATE INDEX `fulfillments_courier_idx` ON `fulfillments` (`courier_id`);--> statement-breakpoint
CREATE TABLE `inventory_count_items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`count_id` integer NOT NULL,
	`product_id` integer NOT NULL,
	`variant_id` integer,
	`system_stock` integer NOT NULL,
	`counted_stock` integer NOT NULL,
	`discrepancy_reason` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`count_id`) REFERENCES `inventory_counts`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`variant_id`) REFERENCES `product_variants`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `inventory_count_items_count_idx` ON `inventory_count_items` (`count_id`);--> statement-breakpoint
CREATE INDEX `inventory_count_items_product_idx` ON `inventory_count_items` (`product_id`);--> statement-breakpoint
CREATE TABLE `inventory_counts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`warehouse_id` integer NOT NULL,
	`status` text DEFAULT 'confirmed' NOT NULL,
	`note` text,
	`created_by` integer,
	`confirmed_by` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`confirmed_at` integer,
	FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`confirmed_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `inventory_counts_warehouse_idx` ON `inventory_counts` (`warehouse_id`);--> statement-breakpoint
CREATE INDEX `inventory_counts_status_idx` ON `inventory_counts` (`status`);--> statement-breakpoint
CREATE INDEX `inventory_counts_created_idx` ON `inventory_counts` (`created_at`);--> statement-breakpoint
CREATE TABLE `inventory_movements` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`warehouse_id` integer,
	`product_id` integer NOT NULL,
	`variant_id` integer,
	`before_stock` integer NOT NULL,
	`after_stock` integer NOT NULL,
	`delta` integer NOT NULL,
	`reason` text NOT NULL,
	`source_type` text DEFAULT 'adjustment' NOT NULL,
	`source_id` integer,
	`actor_id` integer,
	`metadata` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`variant_id`) REFERENCES `product_variants`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `inventory_movements_product_idx` ON `inventory_movements` (`product_id`);--> statement-breakpoint
CREATE INDEX `inventory_movements_variant_idx` ON `inventory_movements` (`variant_id`);--> statement-breakpoint
CREATE INDEX `inventory_movements_warehouse_idx` ON `inventory_movements` (`warehouse_id`);--> statement-breakpoint
CREATE INDEX `inventory_movements_source_idx` ON `inventory_movements` (`source_type`,`source_id`);--> statement-breakpoint
CREATE INDEX `inventory_movements_created_idx` ON `inventory_movements` (`created_at`);--> statement-breakpoint
CREATE TABLE `inventory_receipts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`warehouse_id` integer NOT NULL,
	`product_id` integer NOT NULL,
	`variant_id` integer,
	`quantity` integer NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`reference` text,
	`note` text,
	`created_by` integer,
	`confirmed_by` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`confirmed_at` integer,
	FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`variant_id`) REFERENCES `product_variants`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`confirmed_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `inventory_receipts_warehouse_idx` ON `inventory_receipts` (`warehouse_id`);--> statement-breakpoint
CREATE INDEX `inventory_receipts_status_idx` ON `inventory_receipts` (`status`);--> statement-breakpoint
CREATE INDEX `inventory_receipts_created_idx` ON `inventory_receipts` (`created_at`);--> statement-breakpoint
CREATE TABLE `warehouse_stock` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`warehouse_id` integer NOT NULL,
	`product_id` integer NOT NULL,
	`variant_id` integer,
	`stock` integer DEFAULT 0 NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`variant_id`) REFERENCES `product_variants`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `warehouse_stock_base_unique` ON `warehouse_stock` (`warehouse_id`,`product_id`) WHERE "warehouse_stock"."variant_id" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `warehouse_stock_variant_unique` ON `warehouse_stock` (`warehouse_id`,`product_id`,`variant_id`) WHERE "warehouse_stock"."variant_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX `warehouse_stock_product_idx` ON `warehouse_stock` (`product_id`);--> statement-breakpoint
CREATE INDEX `warehouse_stock_variant_idx` ON `warehouse_stock` (`variant_id`);--> statement-breakpoint
CREATE TABLE `warehouses` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`code` text NOT NULL,
	`city` text,
	`address` text,
	`phone` text,
	`is_active` integer DEFAULT true NOT NULL,
	`is_default` integer DEFAULT false NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `warehouses_code_unique` ON `warehouses` (`code`);--> statement-breakpoint
CREATE INDEX `warehouses_default_idx` ON `warehouses` (`is_default`);--> statement-breakpoint
CREATE INDEX `warehouses_active_idx` ON `warehouses` (`is_active`);--> statement-breakpoint
ALTER TABLE `product_variants` ADD `is_active` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `product_variants` ADD `image_url` text;--> statement-breakpoint
ALTER TABLE `product_variants` ADD `created_at` integer DEFAULT (unixepoch()) NOT NULL;--> statement-breakpoint
ALTER TABLE `product_variants` ADD `updated_at` integer DEFAULT (unixepoch()) NOT NULL;--> statement-breakpoint
INSERT OR IGNORE INTO `warehouses` (`name`, `code`, `is_active`, `is_default`)
SELECT 'انبار مرکزی', 'MAIN', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM `warehouses`);--> statement-breakpoint
INSERT OR IGNORE INTO `warehouse_stock` (`warehouse_id`, `product_id`, `variant_id`, `stock`, `updated_at`)
SELECT w.`id`, p.`id`, NULL, p.`stock`, (unixepoch())
FROM `warehouses` w
JOIN `products` p
WHERE w.`is_default` = 1 AND p.`deleted_at` IS NULL;--> statement-breakpoint
INSERT OR IGNORE INTO `warehouse_stock` (`warehouse_id`, `product_id`, `variant_id`, `stock`, `updated_at`)
SELECT w.`id`, v.`product_id`, v.`id`, COALESCE(v.`stock`, 0), (unixepoch())
FROM `warehouses` w
JOIN `product_variants` v
WHERE w.`is_default` = 1 AND v.`stock` IS NOT NULL;--> statement-breakpoint
INSERT OR IGNORE INTO `fulfillments` (`order_id`, `warehouse_id`, `status`, `created_at`, `updated_at`)
SELECT o.`id`, w.`id`,
  CASE o.`status`
    WHEN 'shipped' THEN 'out_for_delivery'
    ELSE 'pending_review'
  END,
  (unixepoch()), (unixepoch())
FROM `orders` o
JOIN `warehouses` w
WHERE w.`is_default` = 1 AND o.`status` IN ('paid', 'processing', 'shipped');--> statement-breakpoint
INSERT OR IGNORE INTO `permissions` (`key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES
('fulfillment.view', 'مشاهده آماده‌سازی سفارش', 'مشاهده صف و جزئیات آماده‌سازی سفارش‌ها', 'fulfillment', 'view', 210),
('fulfillment.manage', 'مدیریت آماده‌سازی سفارش', 'برداشت، بسته‌بندی و آماده‌سازی برای ارسال', 'fulfillment', 'manage', 211),
('fulfillment.assign', 'تخصیص آماده‌سازی و پیک', 'تخصیص انبار، کارمند آماده‌سازی و پیک', 'fulfillment', 'assign', 212),
('courier.view', 'مشاهده ارسال‌های من', 'مشاهده مرسولات تخصیص‌یافته به پیک', 'courier', 'view', 220),
('courier.update', 'ثبت وضعیت تحویل', 'به‌روزرسانی وضعیت تحویل مرسولات تخصیص‌یافته', 'courier', 'update', 221),
('warehouses.view', 'مشاهده انبارها', 'مشاهده انبارها و موجودی هر انبار', 'warehouses', 'view', 230),
('warehouses.manage', 'مدیریت انبارها', 'ایجاد و ویرایش انبارها', 'warehouses', 'manage', 231),
('inventory.count', 'شمارش موجودی', 'ثبت شمارش فیزیکی و اصلاح موجودی بر اساس آن', 'inventory', 'count', 232),
('inventory.discrepancy', 'ثبت مغایرت موجودی', 'ثبت و پیگیری مغایرت شمارش موجودی', 'inventory', 'discrepancy', 233);--> statement-breakpoint
INSERT OR IGNORE INTO `role_permissions` (`role_id`, `permission_id`, `created_at`)
SELECT r.`id`, p.`id`, (unixepoch())
FROM `roles` r, `permissions` p
WHERE p.`key` IN (
  'fulfillment.view', 'fulfillment.manage', 'fulfillment.assign',
  'courier.view', 'courier.update',
  'warehouses.view', 'warehouses.manage',
  'inventory.count', 'inventory.discrepancy'
)
AND (
  r.`key` = 'admin_manager'
  OR (r.`key` = 'inventory_manager' AND p.`key` IN (
    'fulfillment.view', 'fulfillment.manage', 'fulfillment.assign',
    'warehouses.view', 'warehouses.manage',
    'inventory.count', 'inventory.discrepancy'
  ))
  OR (r.`key` = 'warehouse_staff' AND p.`key` IN (
    'fulfillment.view', 'fulfillment.manage', 'fulfillment.assign',
    'warehouses.view', 'inventory.count', 'inventory.discrepancy'
  ))
  OR (r.`key` = 'fulfillment_staff' AND p.`key` IN (
    'fulfillment.view', 'fulfillment.manage', 'fulfillment.assign',
    'courier.view', 'warehouses.view'
  ))
  OR (r.`key` = 'courier' AND p.`key` IN ('courier.view', 'courier.update'))
  OR (r.`key` IN ('finance_manager', 'customer_support') AND p.`key` = 'fulfillment.view')
  OR (r.`key` = 'catalog_manager' AND p.`key` = 'warehouses.view')
  OR (r.`key` = 'analyst' AND p.`key` IN ('fulfillment.view', 'warehouses.view'))
);