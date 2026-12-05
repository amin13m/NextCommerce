CREATE TABLE `notification_reads` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`notification_id` integer NOT NULL,
	`user_id` integer NOT NULL,
	`read_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`notification_id`) REFERENCES `notifications`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `notification_reads_unique` ON `notification_reads` (`notification_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `notification_reads_user_idx` ON `notification_reads` (`user_id`);--> statement-breakpoint
CREATE TABLE `task_history` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`task_id` integer NOT NULL,
	`event_type` text NOT NULL,
	`from_status` text,
	`to_status` text,
	`from_user_id` integer,
	`to_user_id` integer,
	`from_role_id` integer,
	`to_role_id` integer,
	`actor_id` integer,
	`note` text,
	`metadata` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`from_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`to_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`from_role_id`) REFERENCES `roles`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`to_role_id`) REFERENCES `roles`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `task_history_task_idx` ON `task_history` (`task_id`);--> statement-breakpoint
CREATE INDEX `task_history_created_idx` ON `task_history` (`created_at`);--> statement-breakpoint
CREATE TABLE `tasks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`type` text NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`status` text DEFAULT 'pending' NOT NULL,
	`priority` text DEFAULT 'normal' NOT NULL,
	`assigned_user_id` integer,
	`assigned_role_id` integer,
	`related_type` text,
	`related_id` integer,
	`due_date` integer,
	`notes` text,
	`dedupe_key` text,
	`created_by` integer,
	`completed_at` integer,
	`completed_by` integer,
	`cancelled_at` integer,
	`cancelled_by` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`assigned_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`assigned_role_id`) REFERENCES `roles`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`completed_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`cancelled_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `tasks_status_idx` ON `tasks` (`status`);--> statement-breakpoint
CREATE INDEX `tasks_priority_idx` ON `tasks` (`priority`);--> statement-breakpoint
CREATE INDEX `tasks_assigned_user_idx` ON `tasks` (`assigned_user_id`);--> statement-breakpoint
CREATE INDEX `tasks_assigned_role_idx` ON `tasks` (`assigned_role_id`);--> statement-breakpoint
CREATE INDEX `tasks_due_idx` ON `tasks` (`due_date`);--> statement-breakpoint
CREATE INDEX `tasks_related_idx` ON `tasks` (`related_type`,`related_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `tasks_active_dedupe_unique` ON `tasks` (`dedupe_key`) WHERE "tasks"."dedupe_key" IS NOT NULL AND "tasks"."status" IN ('pending','in_progress','waiting');--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_notifications` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer,
	`role_id` integer,
	`type` text DEFAULT 'system' NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`priority` text DEFAULT 'normal' NOT NULL,
	`entity_type` text,
	`entity_id` integer,
	`href` text,
	`dedupe_key` text,
	`is_read` integer DEFAULT false,
	`expires_at` integer,
	`archived_at` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_notifications`("id", "user_id", "title", "body", "is_read", "created_at") SELECT "id", "user_id", "title", "body", "is_read", "created_at" FROM `notifications`;--> statement-breakpoint
DROP TABLE `notifications`;--> statement-breakpoint
ALTER TABLE `__new_notifications` RENAME TO `notifications`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `notifications_user_idx` ON `notifications` (`user_id`);--> statement-breakpoint
CREATE INDEX `notifications_role_idx` ON `notifications` (`role_id`);--> statement-breakpoint
CREATE INDEX `notifications_read_idx` ON `notifications` (`is_read`);--> statement-breakpoint
CREATE INDEX `notifications_created_idx` ON `notifications` (`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `notifications_dedupe_unique` ON `notifications` (`dedupe_key`);--> statement-breakpoint
INSERT INTO `notification_reads` ("notification_id", "user_id", "read_at")
SELECT "id", "user_id", "created_at" FROM `notifications`
WHERE "user_id" IS NOT NULL AND "is_read" = 1;--> statement-breakpoint
INSERT OR IGNORE INTO `permissions` ("key", "name", "description", "module", "action", "sort_order") VALUES
('notifications.view', 'مشاهده اعلان‌ها', 'مشاهده اعلان‌های شخصی و نقش‌های عضو شده', 'notifications', 'view', 190),
('tasks.view', 'مشاهده وظایف', 'مشاهده وظایف تخصیص‌یافته به کاربر یا نقش', 'tasks', 'view', 200),
('tasks.manage', 'مدیریت وظایف', 'تغییر وضعیت، افزودن یادداشت و بستن وظایف', 'tasks', 'manage', 201),
('tasks.assign', 'تخصیص وظیفه', 'تخصیص یا تغییر مسئول وظیفه', 'tasks', 'assign', 202);--> statement-breakpoint
INSERT OR IGNORE INTO `role_permissions` ("role_id", "permission_id", "created_at")
SELECT r."id", p."id", (unixepoch())
FROM `roles` r, `permissions` p
WHERE p."key" IN ('notifications.view', 'tasks.view', 'tasks.manage', 'tasks.assign')
  AND (
    r."key" = 'admin_manager'
    OR (r."key" = 'fulfillment_staff' AND p."key" IN ('notifications.view', 'tasks.view', 'tasks.manage', 'tasks.assign'))
    OR (r."key" IN ('catalog_manager', 'content_manager', 'marketing_manager', 'analyst') AND p."key" IN ('notifications.view', 'tasks.view'))
    OR (r."key" IN ('inventory_manager', 'warehouse_staff', 'courier', 'finance_manager', 'customer_support') AND p."key" IN ('notifications.view', 'tasks.view', 'tasks.manage'))
  );
