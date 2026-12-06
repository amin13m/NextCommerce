CREATE TABLE `product_question_answers` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`question_id` integer NOT NULL,
	`answer` text NOT NULL,
	`answered_by` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`question_id`) REFERENCES `product_questions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`answered_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `product_question_answers_question_idx` ON `product_question_answers` (`question_id`);--> statement-breakpoint
CREATE INDEX `product_question_answers_created_idx` ON `product_question_answers` (`created_at`);--> statement-breakpoint
CREATE TABLE `product_questions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`product_id` integer NOT NULL,
	`user_id` integer NOT NULL,
	`question` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`answer` text,
	`answered_by` integer,
	`answered_at` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`answered_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `product_questions_product_idx` ON `product_questions` (`product_id`);--> statement-breakpoint
CREATE INDEX `product_questions_user_idx` ON `product_questions` (`user_id`);--> statement-breakpoint
CREATE INDEX `product_questions_status_idx` ON `product_questions` (`status`);--> statement-breakpoint
CREATE INDEX `product_questions_created_idx` ON `product_questions` (`created_at`);--> statement-breakpoint
CREATE TABLE `review_history` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`review_id` integer,
	`user_id` integer NOT NULL,
	`product_id` integer NOT NULL,
	`rating` integer NOT NULL,
	`comment` text,
	`status` text NOT NULL,
	`change_type` text NOT NULL,
	`changed_by` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`review_id`) REFERENCES `reviews`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`changed_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `review_history_review_idx` ON `review_history` (`review_id`);--> statement-breakpoint
CREATE INDEX `review_history_user_idx` ON `review_history` (`user_id`);--> statement-breakpoint
CREATE INDEX `review_history_product_idx` ON `review_history` (`product_id`);--> statement-breakpoint
CREATE INDEX `review_history_created_idx` ON `review_history` (`created_at`);--> statement-breakpoint
ALTER TABLE `notifications` ADD `audience` text DEFAULT 'admin' NOT NULL;--> statement-breakpoint
CREATE INDEX `notifications_audience_idx` ON `notifications` (`audience`);--> statement-breakpoint
ALTER TABLE `reviews` ADD `order_item_id` integer REFERENCES order_items(id);--> statement-breakpoint
CREATE INDEX `reviews_order_item_idx` ON `reviews` (`order_item_id`);--> statement-breakpoint

/* Keep historical rows for any pre-existing duplicate review before enforcing
   one active review per customer/product. */
INSERT INTO `review_history` (`review_id`, `user_id`, `product_id`, `rating`, `comment`, `status`, `change_type`, `changed_by`, `created_at`)
SELECT NULL, `user_id`, `product_id`, `rating`, `comment`, `status`, 'deleted', NULL, unixepoch()
FROM `reviews`
WHERE `id` NOT IN (SELECT MAX(`id`) FROM `reviews` GROUP BY `user_id`, `product_id`);--> statement-breakpoint
DELETE FROM `reviews`
WHERE `id` NOT IN (SELECT MAX(`id`) FROM `reviews` GROUP BY `user_id`, `product_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `reviews_user_product_unique` ON `reviews` (`user_id`,`product_id`);--> statement-breakpoint

/* ================= PHASE 6 PERMISSIONS ================= */
INSERT OR IGNORE INTO `permissions` (`key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES
('questions.view', 'مشاهده پرسش‌های محصولات', 'مشاهده پرسش‌های مشتریان و وضعیت پاسخ آن‌ها', 'questions', 'view', 164),
('questions.manage', 'مدیریت پرسش‌های محصولات', 'پاسخ، ویرایش پاسخ و تغییر وضعیت پرسش‌ها', 'questions', 'manage', 165);--> statement-breakpoint

INSERT OR IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.id, p.id FROM `roles` r JOIN `permissions` p
WHERE (r.key IN ('admin_manager', 'catalog_manager', 'customer_support', 'content_manager')
       AND p.key IN ('questions.view','questions.manage'))
   OR (r.key = 'marketing_manager' AND p.key = 'questions.view');