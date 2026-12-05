export type NotificationPriority = "low" | "normal" | "high" | "urgent"

export type NotificationPriorityFilter =
  | "all"
  | NotificationPriority

export type NotificationReadFilter = "all" | "unread" | "read"

export interface NotificationListItem {
  id: number
  type: string
  title: string
  body: string
  priority: NotificationPriority
  href: string | null
  entityType: string | null
  entityId: number | null
  isRead: boolean
  recipientRoleName: string | null
  createdAt: Date | null
  expiresAt: Date | null
}

export interface NotificationListQuery {
  status?: NotificationReadFilter
  type?: string
  priority?: NotificationPriorityFilter
  page?: number
  pageSize?: number
}

export interface NotificationListResult {
  items: NotificationListItem[]
  total: number
  page: number
  pageSize: number
  pageCount: number
  unreadCount: number
}

export interface NotificationInput {
  userId?: number | null
  roleId?: number | null
  type: string
  title: string
  body: string
  priority?: NotificationPriority
  entityType?: string | null
  entityId?: number | null
  href?: string | null
  dedupeKey?: string | null
  expiresAt?: Date | null
}

export interface NotificationTypeOption {
  value: string
  label: string
}

export type NotificationActionState = {
  success: boolean
  message?: string
}

export const NOTIFICATION_PRIORITY_META: Record<
  NotificationPriority,
  { label: string; badge: string; dot: string }
> = {
  low: {
    label: "کم",
    badge: "bg-muted text-muted-foreground",
    dot: "bg-muted-foreground",
  },
  normal: {
    label: "معمولی",
    badge: "bg-info-soft text-info-strong",
    dot: "bg-info",
  },
  high: {
    label: "بالا",
    badge: "bg-warning-soft text-warning-strong",
    dot: "bg-warning",
  },
  urgent: {
    label: "فوری",
    badge: "bg-danger-soft text-danger-strong",
    dot: "bg-danger",
  },
}

export const NOTIFICATION_TYPE_LABELS: Record<string, string> = {
  system: "سیستم",
  "order.created": "سفارش جدید",
  "order.paid": "پرداخت سفارش",
  "order.processing": "پردازش سفارش",
  "order.shipped": "ارسال سفارش",
  "order.cancelled": "لغو سفارش",
  "payment.failed": "خطای پرداخت",
  "payment.refunded": "بازگشت وجه",
  "payment.cod_collected": "دریافت وجه COD",
  "inventory.low_stock": "کمبود موجودی",
  "inventory.received": "رسید کالا",
  "task.assigned": "تخصیص وظیفه",
  "task.updated": "به‌روزرسانی وظیفه",
}

export function notificationTypeLabel(type: string): string {
  return NOTIFICATION_TYPE_LABELS[type] ?? type
}
