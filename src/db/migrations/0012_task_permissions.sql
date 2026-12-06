INSERT OR IGNORE INTO `permissions` (`key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES ('tasks.reassign', 'تغییر مسئول وظیفه', 'تغییر مسئول وظیفه‌ای که قبلاً تخصیص یافته است', 'tasks', 'reassign', 203);--> statement-breakpoint
INSERT OR IGNORE INTO `permissions` (`key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES ('tasks.unassign', 'برداشتن مسئول وظیفه', 'حذف مسئول وظیفه بدون واگذاری به کاربر دیگر', 'tasks', 'unassign', 204);--> statement-breakpoint
INSERT OR IGNORE INTO `permissions` (`key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES ('tasks.manage_all', 'مدیریت همه وظایف', 'مشاهده و مدیریت تمام وظایف سازمان و اعمال بازنویسی مدیر', 'tasks', 'manage_all', 205);--> statement-breakpoint
INSERT OR IGNORE INTO `permissions` (`key`, `name`, `description`, `module`, `action`, `sort_order`) VALUES ('tasks.reopen', 'بازگشایی وظیفه', 'بازگرداندن وظیفه تکمیل‌شده به وضعیت در حال انجام با ثبت دلیل', 'tasks', 'reopen', 206);--> statement-breakpoint
INSERT OR IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.`id`, p.`id`
FROM `roles` r, `permissions` p
WHERE (r.`key` = 'admin_manager' AND p.`key` IN ('tasks.reassign', 'tasks.unassign', 'tasks.manage_all', 'tasks.reopen'))
   OR (r.`key` = 'inventory_manager' AND p.`key` IN ('tasks.reassign', 'tasks.unassign'))
   OR (r.`key` = 'fulfillment_staff' AND p.`key` IN ('tasks.reassign', 'tasks.unassign'));
