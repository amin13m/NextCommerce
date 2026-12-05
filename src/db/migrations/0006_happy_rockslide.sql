CREATE TABLE `permissions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`key` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`module` text NOT NULL,
	`action` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `permissions_key_unique` ON `permissions` (`key`);--> statement-breakpoint
CREATE INDEX `permissions_module_idx` ON `permissions` (`module`);--> statement-breakpoint
CREATE INDEX `permissions_sort_idx` ON `permissions` (`sort_order`);--> statement-breakpoint
CREATE TABLE `role_permissions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`role_id` integer NOT NULL,
	`permission_id` integer NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`permission_id`) REFERENCES `permissions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `role_permissions_role_permission_unique` ON `role_permissions` (`role_id`,`permission_id`);--> statement-breakpoint
CREATE INDEX `role_permissions_role_idx` ON `role_permissions` (`role_id`);--> statement-breakpoint
CREATE INDEX `role_permissions_permission_idx` ON `role_permissions` (`permission_id`);--> statement-breakpoint
CREATE TABLE `roles` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`key` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`is_system` integer DEFAULT false NOT NULL,
	`is_super_admin` integer DEFAULT false NOT NULL,
	`deleted_at` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `roles_key_unique` ON `roles` (`key`);--> statement-breakpoint
CREATE INDEX `roles_super_idx` ON `roles` (`is_super_admin`);--> statement-breakpoint
CREATE TABLE `staff_profiles` (
	`user_id` integer PRIMARY KEY NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_by` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `staff_profiles_active_idx` ON `staff_profiles` (`is_active`);--> statement-breakpoint
CREATE TABLE `user_roles` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`role_id` integer NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`assigned_by` integer,
	`assigned_at` integer DEFAULT (unixepoch()) NOT NULL,
	`revoked_by` integer,
	`revoked_at` integer,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`assigned_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`revoked_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_roles_user_role_unique` ON `user_roles` (`user_id`,`role_id`);--> statement-breakpoint
CREATE INDEX `user_roles_user_idx` ON `user_roles` (`user_id`);--> statement-breakpoint
CREATE INDEX `user_roles_role_idx` ON `user_roles` (`role_id`);--> statement-breakpoint
CREATE INDEX `user_roles_active_idx` ON `user_roles` (`is_active`);
--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (1, 'dashboard.view', 'مشاهده داشبورد', 'دسترسی به صفحه اصلی پنل مدیریت', 'dashboard', 'view', 10);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (2, 'products.view', 'مشاهده محصولات', 'مشاهده فهرست و جزئیات محصولات', 'products', 'view', 20);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (3, 'products.create', 'ایجاد محصول', 'افزودن محصول جدید', 'products', 'create', 21);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (4, 'products.update', 'ویرایش محصول', 'ویرایش اطلاعات و وضعیت محصول', 'products', 'update', 22);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (5, 'products.delete', 'حذف محصول', 'حذف نرم محصول از فروشگاه', 'products', 'delete', 23);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (6, 'categories.view', 'مشاهده دسته‌بندی‌ها', 'مشاهده ساختار دسته‌بندی‌ها', 'categories', 'view', 30);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (7, 'categories.create', 'ایجاد دسته‌بندی', 'افزودن دسته‌بندی جدید', 'categories', 'create', 31);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (8, 'categories.update', 'ویرایش دسته‌بندی', 'ویرایش دسته‌بندی موجود', 'categories', 'update', 32);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (9, 'categories.delete', 'حذف دسته‌بندی', 'حذف دسته‌بندی', 'categories', 'delete', 33);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (10, 'brands.view', 'مشاهده برندها', 'مشاهده برندهای ثبت‌شده', 'brands', 'view', 40);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (11, 'brands.create', 'ایجاد برند', 'افزودن برند جدید', 'brands', 'create', 41);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (12, 'brands.update', 'ویرایش برند', 'تغییر نام برند', 'brands', 'update', 42);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (13, 'brands.delete', 'حذف برند', 'حذف برند از محصولات', 'brands', 'delete', 43);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (14, 'orders.view', 'مشاهده سفارش‌ها', 'مشاهده فهرست و جزئیات سفارش‌ها', 'orders', 'view', 50);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (15, 'orders.assign', 'تخصیص سفارش', 'تخصیص سفارش به کارمند یا انبار', 'orders', 'assign', 51);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (16, 'orders.process', 'پردازش سفارش', 'تغییر وضعیت پردازش سفارش', 'orders', 'process', 52);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (17, 'orders.approve', 'تأیید سفارش', 'تأیید نهایی و تسویه سفارش', 'orders', 'approve', 53);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (18, 'inventory.view', 'مشاهده موجودی', 'مشاهده موجودی و تاریخچه تغییرات', 'inventory', 'view', 60);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (19, 'inventory.adjust', 'تعدیل موجودی', 'کاهش یا اصلاح موجودی', 'inventory', 'adjust', 61);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (20, 'inventory.receive', 'دریافت کالا', 'افزودن موجودی از طریق رسید کالا', 'inventory', 'receive', 62);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (21, 'shipping.view', 'مشاهده ارسال', 'مشاهده اطلاعات ارسال سفارش‌ها', 'shipping', 'view', 70);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (22, 'shipping.assign', 'تخصیص ارسال', 'تخصیص سفارش به پیک یا شرکت ارسال', 'shipping', 'assign', 71);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (23, 'shipping.update_status', 'تغییر وضعیت ارسال', 'ثبت ارسال و تحویل سفارش', 'shipping', 'update_status', 72);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (24, 'payments.view', 'مشاهده پرداخت‌ها', 'مشاهده تراکنش‌ها و وضعیت پرداخت', 'payments', 'view', 80);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (25, 'payments.collect', 'دریافت وجه', 'ثبت دریافت وجه پرداخت در محل', 'payments', 'collect', 81);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (26, 'payments.refund', 'بازپرداخت', 'بازپرداخت تراکنش موفق', 'payments', 'refund', 82);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (27, 'customers.view', 'مشاهده مشتریان', 'مشاهده فهرست و پرونده مشتریان', 'customers', 'view', 90);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (28, 'customers.update', 'ویرایش مشتری', 'فعال یا غیرفعال کردن حساب مشتری', 'customers', 'update', 91);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (29, 'staff.view', 'مشاهده کارکنان', 'مشاهده فهرست کارکنان و تاریخچه نقش‌ها', 'staff', 'view', 100);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (30, 'staff.manage', 'مدیریت کارکنان', 'تخصیص نقش و فعال/غیرفعال کردن دسترسی کارکنان', 'staff', 'manage', 101);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (31, 'roles.view', 'مشاهده نقش‌ها', 'مشاهده نقش‌ها و ماتریس دسترسی', 'roles', 'view', 110);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (32, 'roles.manage', 'مدیریت نقش‌ها', 'ایجاد و ویرایش نقش‌ها و دسترسی‌ها', 'roles', 'manage', 111);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (33, 'settings.view', 'مشاهده تنظیمات', 'مشاهده تنظیمات فروشگاه', 'settings', 'view', 120);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (34, 'settings.manage', 'مدیریت تنظیمات', 'تغییر تنظیمات فروشگاه', 'settings', 'manage', 121);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (35, 'reports.view', 'مشاهده گزارش‌ها', 'دسترسی به گزارش‌های فروش و عملکرد', 'reports', 'view', 130);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (36, 'audit.view', 'مشاهده سوابق حسابرسی', 'مشاهده رویدادهای مدیریتی', 'audit', 'view', 140);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (37, 'audit.cleanup', 'پاک‌سازی سوابق حسابرسی', 'حذف کنترل‌شده سوابق قدیمی', 'audit', 'cleanup', 141);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (38, 'marketing.view', 'مشاهده بازاریابی', 'مشاهده تخفیف‌ها و کمپین‌ها', 'marketing', 'view', 150);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (39, 'marketing.manage', 'مدیریت بازاریابی', 'ایجاد و ویرایش تخفیف‌ها و کمپین‌ها', 'marketing', 'manage', 151);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (40, 'messages.view', 'مشاهده پیام‌ها', 'مشاهده پیام‌های مشتریان', 'messages', 'view', 160);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (41, 'messages.manage', 'مدیریت پیام‌ها', 'پاسخ و رسیدگی به پیام‌ها', 'messages', 'manage', 161);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (42, 'reviews.view', 'مشاهده نظرات', 'مشاهده نظرات محصولات', 'reviews', 'view', 170);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (43, 'reviews.update', 'بررسی نظرات', 'تأیید یا ویرایش نظرات', 'reviews', 'update', 171);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (44, 'reviews.delete', 'حذف نظرات', 'حذف نظر نامناسب', 'reviews', 'delete', 172);--> statement-breakpoint
INSERT INTO `permissions` (`id`, `key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES (45, 'media.upload', 'بارگذاری رسانه', 'بارگذاری تصویر محصول و دسته‌بندی', 'media', 'upload', 180);--> statement-breakpoint
INSERT INTO `roles` (`id`, `key`, `name`, `description`, `is_system`, `is_super_admin`) VALUES (1, 'super_admin', 'مدیر کل', 'دسترسی کامل به تمام بخش‌ها. تنها نقش دارای مجوز مدیریت کامل نقش‌ها و محافظت از آخرین مدیر کل.', 1, 1);--> statement-breakpoint
INSERT INTO `roles` (`id`, `key`, `name`, `description`, `is_system`, `is_super_admin`) VALUES (2, 'admin_manager', 'مدیر / سرپرست', 'مدیریت عملیات روزمره فروشگاه، کارکنان و تنظیمات، بدون تغییر نقش‌ها یا پاک‌سازی سوابق حسابرسی.', 1, 0);--> statement-breakpoint
INSERT INTO `roles` (`id`, `key`, `name`, `description`, `is_system`, `is_super_admin`) VALUES (3, 'catalog_manager', 'مدیر کاتالوگ', 'مدیریت محصولات، دسته‌بندی‌ها، برندها و رسانه محصولات.', 1, 0);--> statement-breakpoint
INSERT INTO `roles` (`id`, `key`, `name`, `description`, `is_system`, `is_super_admin`) VALUES (4, 'inventory_manager', 'مدیر انبار', 'مدیریت موجودی، رسید کالا و نظارت بر وضعیت سفارش‌ها.', 1, 0);--> statement-breakpoint
INSERT INTO `roles` (`id`, `key`, `name`, `description`, `is_system`, `is_super_admin`) VALUES (5, 'warehouse_staff', 'کارمند انبار', 'ثبت موجودی و آماده‌سازی سفارش‌ها برای ارسال.', 1, 0);--> statement-breakpoint
INSERT INTO `roles` (`id`, `key`, `name`, `description`, `is_system`, `is_super_admin`) VALUES (6, 'fulfillment_staff', 'کارمند آماده‌سازی سفارش', 'پردازش سفارش، تخصیص ارسال و پیگیری تحویل.', 1, 0);--> statement-breakpoint
INSERT INTO `roles` (`id`, `key`, `name`, `description`, `is_system`, `is_super_admin`) VALUES (7, 'courier', 'پیک', 'مشاهده سفارش‌های ارسالی و ثبت وضعیت تحویل.', 1, 0);--> statement-breakpoint
INSERT INTO `roles` (`id`, `key`, `name`, `description`, `is_system`, `is_super_admin`) VALUES (8, 'finance_manager', 'مدیر مالی', 'نظارت بر پرداخت‌ها، دریافت وجه، بازپرداخت و گزارش‌ها.', 1, 0);--> statement-breakpoint
INSERT INTO `roles` (`id`, `key`, `name`, `description`, `is_system`, `is_super_admin`) VALUES (9, 'customer_support', 'پشتیبانی مشتریان', 'پاسخ به مشتریان و مدیریت حساب و پیگیری سفارش.', 1, 0);--> statement-breakpoint
INSERT INTO `roles` (`id`, `key`, `name`, `description`, `is_system`, `is_super_admin`) VALUES (10, 'content_manager', 'مدیر محتوا', 'ویرایش اطلاعات محصول، دسته‌بندی، برند و نظرات.', 1, 0);--> statement-breakpoint
INSERT INTO `roles` (`id`, `key`, `name`, `description`, `is_system`, `is_super_admin`) VALUES (11, 'marketing_manager', 'مدیر بازاریابی', 'مدیریت تخفیف‌ها، پیام‌ها و گزارش‌های فروش.', 1, 0);--> statement-breakpoint
INSERT INTO `roles` (`id`, `key`, `name`, `description`, `is_system`, `is_super_admin`) VALUES (12, 'analyst', 'تحلیل‌گر', 'دسترسی فقط‌خواندنی به گزارش‌ها و داده‌های کلیدی فروشگاه.', 1, 0);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 1);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 2);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 3);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 4);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 5);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 6);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 7);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 8);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 9);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 10);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 11);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 12);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 13);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 14);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 15);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 16);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 17);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 18);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 19);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 20);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 21);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 22);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 23);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 24);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 25);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 26);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 27);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 28);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 29);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 30);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 31);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 33);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 34);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 35);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 36);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 38);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 39);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 40);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 41);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 42);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 43);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 44);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (2, 45);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (3, 1);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (3, 2);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (3, 3);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (3, 4);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (3, 5);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (3, 6);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (3, 7);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (3, 8);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (3, 9);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (3, 10);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (3, 11);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (3, 12);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (3, 13);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (3, 18);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (3, 45);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (3, 35);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (4, 1);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (4, 2);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (4, 4);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (4, 18);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (4, 19);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (4, 20);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (4, 14);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (4, 21);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (4, 35);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (5, 1);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (5, 2);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (5, 18);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (5, 19);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (5, 20);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (5, 14);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (5, 16);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (5, 21);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (5, 23);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (6, 1);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (6, 2);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (6, 14);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (6, 15);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (6, 16);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (6, 21);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (6, 22);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (6, 23);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (6, 18);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (6, 27);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (7, 1);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (7, 14);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (7, 21);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (7, 23);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (8, 1);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (8, 2);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (8, 14);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (8, 17);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (8, 24);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (8, 25);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (8, 26);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (8, 35);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (8, 27);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (9, 1);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (9, 2);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (9, 14);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (9, 24);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (9, 27);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (9, 28);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (9, 40);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (9, 41);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (10, 1);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (10, 2);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (10, 4);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (10, 6);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (10, 8);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (10, 10);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (10, 12);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (10, 42);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (10, 43);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (10, 44);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (10, 45);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (10, 38);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (11, 1);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (11, 2);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (11, 35);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (11, 38);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (11, 39);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (11, 40);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (11, 41);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (11, 42);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (11, 45);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (12, 1);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (12, 35);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (12, 2);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (12, 14);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (12, 18);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (12, 24);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (12, 27);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES (12, 36);--> statement-breakpoint
INSERT INTO `staff_profiles` (`user_id`, `is_active`, `created_at`, `updated_at`) SELECT `id`, 1, unixepoch(), unixepoch() FROM `users` WHERE `role` IN ('super_admin', 'admin');--> statement-breakpoint
INSERT INTO `user_roles` (`user_id`, `role_id`, `is_active`, `assigned_at`, `updated_at`) SELECT `id`, CASE WHEN `role` = 'super_admin' THEN 1 ELSE 2 END, 1, unixepoch(), unixepoch() FROM `users` WHERE `role` IN ('super_admin', 'admin');
