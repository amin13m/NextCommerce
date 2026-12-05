CREATE TABLE `banners` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`subtitle` text,
	`media_id` integer,
	`image_url` text,
	`link_url` text,
	`placement` text DEFAULT 'promotional' NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`starts_at` integer,
	`ends_at` integer,
	`created_by` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`media_id`) REFERENCES `media`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `banners_placement_idx` ON `banners` (`placement`);--> statement-breakpoint
CREATE INDEX `banners_active_idx` ON `banners` (`is_active`);--> statement-breakpoint
CREATE INDEX `banners_sort_idx` ON `banners` (`sort_order`);--> statement-breakpoint
CREATE TABLE `brands` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`slug` text NOT NULL,
	`description` text,
	`website` text,
	`logo_media_id` integer,
	`seo_title` text,
	`seo_description` text,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`logo_media_id`) REFERENCES `media`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `brands_name_unique` ON `brands` (`name`);--> statement-breakpoint
CREATE UNIQUE INDEX `brands_slug_unique` ON `brands` (`slug`);--> statement-breakpoint
CREATE INDEX `brands_active_idx` ON `brands` (`is_active`);--> statement-breakpoint
CREATE TABLE `contact_messages` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`phone` text,
	`subject` text NOT NULL,
	`message` text NOT NULL,
	`status` text DEFAULT 'new' NOT NULL,
	`assigned_to` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`assigned_to`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `contact_messages_status_idx` ON `contact_messages` (`status`);--> statement-breakpoint
CREATE INDEX `contact_messages_assigned_idx` ON `contact_messages` (`assigned_to`);--> statement-breakpoint
CREATE INDEX `contact_messages_user_idx` ON `contact_messages` (`user_id`);--> statement-breakpoint
CREATE INDEX `contact_messages_created_idx` ON `contact_messages` (`created_at`);--> statement-breakpoint
CREATE TABLE `customer_notes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`author_id` integer,
	`note` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `customer_notes_user_idx` ON `customer_notes` (`user_id`);--> statement-breakpoint
CREATE INDEX `customer_notes_created_idx` ON `customer_notes` (`created_at`);--> statement-breakpoint
CREATE TABLE `message_replies` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`message_id` integer NOT NULL,
	`author_id` integer,
	`body` text NOT NULL,
	`is_staff` integer DEFAULT true NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`message_id`) REFERENCES `contact_messages`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `message_replies_message_idx` ON `message_replies` (`message_id`);--> statement-breakpoint
CREATE INDEX `message_replies_created_idx` ON `message_replies` (`created_at`);--> statement-breakpoint
CREATE TABLE `wallet_transactions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`amount` integer NOT NULL,
	`balance_after` integer NOT NULL,
	`reason` text NOT NULL,
	`source_type` text DEFAULT 'adjustment' NOT NULL,
	`source_id` integer,
	`actor_id` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `wallet_transactions_user_idx` ON `wallet_transactions` (`user_id`);--> statement-breakpoint
CREATE INDEX `wallet_transactions_created_idx` ON `wallet_transactions` (`created_at`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_coupon_usages` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`coupon_id` integer NOT NULL,
	`order_id` integer,
	`discount_amount` integer DEFAULT 0 NOT NULL,
	`used_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`coupon_id`) REFERENCES `coupons`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_coupon_usages`("user_id", "coupon_id") SELECT "user_id", "coupon_id" FROM `coupon_usages` WHERE "user_id" IS NOT NULL AND "coupon_id" IS NOT NULL;--> statement-breakpoint
DROP TABLE `coupon_usages`;--> statement-breakpoint
ALTER TABLE `__new_coupon_usages` RENAME TO `coupon_usages`;--> statement-breakpoint
CREATE INDEX `coupon_usages_coupon_idx` ON `coupon_usages` (`coupon_id`);--> statement-breakpoint
CREATE INDEX `coupon_usages_user_idx` ON `coupon_usages` (`user_id`);--> statement-breakpoint
CREATE INDEX `coupon_usages_order_idx` ON `coupon_usages` (`order_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `coupon_usages_order_unique` ON `coupon_usages` (`coupon_id`,`order_id`);--> statement-breakpoint
CREATE TABLE `__new_coupons` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`code` text NOT NULL,
	`description` text,
	`percent` integer NOT NULL,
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
INSERT INTO `__new_coupons`("id", "code", "percent", "max_usage", "used_count", "expires_at") SELECT "id", "code", "percent", "max_usage", "used_count", "expires_at" FROM `coupons`;--> statement-breakpoint
DROP TABLE `coupons`;--> statement-breakpoint
ALTER TABLE `__new_coupons` RENAME TO `coupons`;--> statement-breakpoint
CREATE UNIQUE INDEX `coupons_code_unique` ON `coupons` (`code`);--> statement-breakpoint
CREATE INDEX `coupons_active_idx` ON `coupons` (`is_active`);--> statement-breakpoint
CREATE INDEX `coupons_expires_idx` ON `coupons` (`expires_at`);--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
ALTER TABLE `orders` ADD `subtotal` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `orders` ADD `discount_total` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `orders` ADD `coupon_id` integer;--> statement-breakpoint
ALTER TABLE `orders` ADD `coupon_code` text;--> statement-breakpoint
ALTER TABLE `products` ADD `brand_id` integer REFERENCES brands(id);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_reviews` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`product_id` integer NOT NULL,
	`rating` integer NOT NULL,
	`comment` text,
	`status` text DEFAULT 'pending' NOT NULL,
	`moderated_by` integer,
	`moderated_at` integer,
	`moderation_note` text,
	`created_at` integer DEFAULT (unixepoch()),
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`moderated_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);--> statement-breakpoint
INSERT INTO `__new_reviews`("id", "user_id", "product_id", "rating", "comment", "status", "created_at", "updated_at") SELECT "id", "user_id", "product_id", "rating", "comment", 'approved', "created_at", COALESCE("created_at", unixepoch()) FROM `reviews`;--> statement-breakpoint
DROP TABLE `reviews`;--> statement-breakpoint
ALTER TABLE `__new_reviews` RENAME TO `reviews`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `reviews_product_idx` ON `reviews` (`product_id`);--> statement-breakpoint
CREATE INDEX `reviews_user_idx` ON `reviews` (`user_id`);--> statement-breakpoint
CREATE INDEX `reviews_status_idx` ON `reviews` (`status`);--> statement-breakpoint
CREATE INDEX `reviews_created_idx` ON `reviews` (`created_at`);--> statement-breakpoint

/* ================= PHASE 5 BACKFILL ================= */
UPDATE `orders` SET `subtotal` = `total` WHERE `subtotal` = 0;--> statement-breakpoint
UPDATE `reviews` SET `status` = 'approved' WHERE `status` = 'pending';--> statement-breakpoint
INSERT OR IGNORE INTO `brands` (`name`, `slug`)
SELECT `brand`, lower(replace(replace(trim(`brand`), ' ', '-'), '/', '-'))
FROM `products`
WHERE `brand` IS NOT NULL AND trim(`brand`) <> ''
GROUP BY lower(trim(`brand`));--> statement-breakpoint
UPDATE `products`
SET `brand_id` = (
  SELECT `brands`.`id` FROM `brands`
  WHERE lower(`brands`.`name`) = lower(`products`.`brand`)
  LIMIT 1
)
WHERE `brand` IS NOT NULL AND `brand_id` IS NULL;--> statement-breakpoint

/* ================= PHASE 5 PERMISSIONS ================= */
INSERT OR IGNORE INTO `permissions` (`key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES
('discounts.view', 'مشاهده کدهای تخفیف', 'مشاهده کوپن‌ها، سقف استفاده و تاریخ انقضا', 'discounts', 'view', 152),
('discounts.manage', 'مدیریت کدهای تخفیف', 'ایجاد، ویرایش و غیرفعال‌سازی کوپن‌ها', 'discounts', 'manage', 153),
('media.view', 'مشاهده کتابخانه رسانه', 'مشاهده فایل‌ها، جستجو و ردیابی استفاده', 'media', 'view', 173),
('media.delete', 'حذف رسانه', 'حذف ایمن فایل‌های بدون استفاده و پاک‌سازی یتیم‌ها', 'media', 'delete', 174),
('tags.view', 'مشاهده برچسب‌ها', 'مشاهده برچسب‌ها و تعداد استفاده', 'tags', 'view', 175),
('tags.manage', 'مدیریت برچسب‌ها', 'تغییر نام، ادغام و حذف برچسب‌ها', 'tags', 'manage', 176),
('content.view', 'مشاهده محتوا و بنرها', 'مشاهده بنرهای صفحه اصلی و کمپین‌ها', 'content', 'view', 177),
('content.manage', 'مدیریت محتوا و بنرها', 'ایجاد و زمان‌بندی بنرهای فروشگاه', 'content', 'manage', 178),
('modules.manage', 'مدیریت ماژول‌ها', 'فعال یا غیرفعال کردن ماژول‌های فروشگاه بدون حذف داده', 'modules', 'manage', 182),
('customers.wallet', 'مدیریت کیف پول مشتری', 'ثبت اصلاح کیف پول از طریق دفتر تراکنش‌های تغییرناپذیر', 'customers', 'wallet', 183),
('reports.export', 'خروجی گزارش‌ها', 'دریافت فایل CSV از گزارش‌های مجاز', 'reports', 'export', 184);--> statement-breakpoint

/* Role grants for the new permissions. Super admin is implicit. */
INSERT OR IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.id, p.id FROM `roles` r JOIN `permissions` p
WHERE (r.key = 'admin_manager' AND p.key IN (
  'discounts.view','discounts.manage','media.view','media.delete','tags.view','tags.manage',
  'content.view','content.manage','customers.wallet','reports.export'
))
OR (r.key = 'marketing_manager' AND p.key IN (
  'discounts.view','discounts.manage','media.view','content.view','content.manage','reports.export'
))
OR (r.key = 'catalog_manager' AND p.key IN (
  'media.view','media.delete','tags.view','tags.manage'
))
OR (r.key = 'content_manager' AND p.key IN (
  'media.view','media.delete','tags.view','tags.manage','content.view','content.manage'
))
OR (r.key = 'finance_manager' AND p.key IN (
  'customers.wallet','reports.export'
))
OR (r.key = 'analyst' AND p.key = 'reports.export');
