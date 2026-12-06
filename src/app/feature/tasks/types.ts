export const TASK_STATUSES = [
  "pending",
  "in_progress",
  "waiting",
  "completed",
  "cancelled",
] as const

export type TaskStatus = (typeof TASK_STATUSES)[number]

export const TASK_PRIORITIES = [
  "low",
  "normal",
  "high",
  "urgent",
] as const

export type TaskPriority = (typeof TASK_PRIORITIES)[number]

export const TASK_STATUS_META: Record<
  TaskStatus,
  { label: string; badge: string; dot: string }
> = {
  pending: {
    label: "در انتظار",
    badge: "bg-warning-soft text-warning-strong",
    dot: "bg-warning",
  },
  in_progress: {
    label: "در حال انجام",
    badge: "bg-info-soft text-info-strong",
    dot: "bg-info",
  },
  waiting: {
    label: "در انتظار پاسخ",
    badge: "bg-primary-soft text-primary-strong",
    dot: "bg-primary",
  },
  completed: {
    label: "تکمیل شده",
    badge: "bg-success-soft text-success-strong",
    dot: "bg-success",
  },
  cancelled: {
    label: "لغو شده",
    badge: "bg-muted text-muted-foreground",
    dot: "bg-muted-foreground",
  },
}

export const TASK_PRIORITY_META: Record<
  TaskPriority,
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

/**
 * Explicit workflow. Completed work may be reopened by a user with the
 * dedicated reopen permission; the original completion remains in history.
 * Cancelled work stays terminal.
 */
export const TASK_TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  pending: ["in_progress", "waiting", "completed", "cancelled"],
  in_progress: ["pending", "waiting", "completed", "cancelled"],
  waiting: ["pending", "in_progress", "completed", "cancelled"],
  completed: ["in_progress"],
  cancelled: [],
}

export const OPEN_TASK_STATUSES: TaskStatus[] = [
  "pending",
  "in_progress",
  "waiting",
]

export type TaskType =
  | "order_review"
  | "order_fulfillment"
  | "courier_assignment"
  | "courier_delivery"
  | "inventory_low_stock"
  | "inventory_receive"
  | "inventory_receipt"
  | "payment_failure"
  | "refund_review"
  | "cod_collection"
  | "support_case"
  | "delivery_failure"
  | "delivery_exception"
  | "custom"

export const TASK_TYPE_LABELS: Record<string, string> = {
  order_review: "بررسی سفارش جدید",
  order_fulfillment: "آماده‌سازی سفارش",
  courier_assignment: "تخصیص پیک",
  courier_delivery: "پیگیری تحویل",
  inventory_low_stock: "کمبود موجودی",
  inventory_receive: "رسید کالا",
  inventory_receipt: "ثبت و تأیید رسید کالا",
  payment_failure: "پیگیری خطای پرداخت",
  refund_review: "بررسی بازگشت وجه",
  cod_collection: "وصول وجه COD",
  support_case: "پرونده پشتیبانی",
  delivery_failure: "پیگیری تحویل ناموفق",
  delivery_exception: "بررسی استثنای تحویل",
  custom: "وظیفه سفارشی",
}

export function taskTypeLabel(type: string): string {
  return TASK_TYPE_LABELS[type] ?? "سایر وظایف"
}

export interface TaskListItem {
  id: number
  type: string
  title: string
  description: string | null
  status: TaskStatus
  priority: TaskPriority
  assignedUserId: number | null
  assignedUserName: string | null
  assignedRoleId: number | null
  assignedRoleName: string | null
  relatedType: string | null
  relatedId: number | null
  dueDate: Date | null
  notes: string | null
  isOverdue: boolean
  createdAt: Date
  updatedAt: Date
  completedAt: Date | null
  completedByName: string | null
  cancelledAt: Date | null
  cancelledByName: string | null
  /** Latest completion/cancellation note, when available. */
  completionReason: string | null
  /** manual | automatic, resolved from task history metadata. */
  completionSource: "manual" | "automatic" | null
}

export interface TaskHistoryItem {
  id: number
  eventType: string
  fromStatus: TaskStatus | null
  toStatus: TaskStatus | null
  fromUserName: string | null
  toUserName: string | null
  fromRoleName: string | null
  toRoleName: string | null
  actorName: string | null
  note: string | null
  metadata: Record<string, unknown> | null
  createdAt: Date
}

export interface TaskDetail extends TaskListItem {
  createdByName: string | null
  history: TaskHistoryItem[]
}

export interface TaskListQuery {
  status?: TaskStatus | "all" | "open"
  type?: string
  /** Multi-type filter used by dashboard groups. Takes precedence over `type`. */
  types?: string[]
  priority?: TaskPriority | "all"
  search?: string
  page?: number
  pageSize?: number
}

export interface TaskListResult {
  items: TaskListItem[]
  total: number
  page: number
  pageSize: number
  pageCount: number
  openCount: number
}

export interface TaskCounts {
  open: number
  pending: number
  inProgress: number
  waiting: number
  overdue: number
  completed: number
  cancelled: number
}

export interface TaskActionState {
  success: boolean
  message?: string
  taskId?: number
}

export interface TaskCreationInput {
  type?: string
  title: string
  description?: string | null
  priority?: TaskPriority
  assignedUserId?: number | null
  assignedRoleId?: number | null
  relatedType?: string | null
  relatedId?: number | null
  dueDate?: Date | null
  notes?: string | null
  dedupeKey?: string | null
  createdBy?: number | null
}

export interface TaskAssignmentInput {
  taskId: number
  assignedUserId?: number | null
  assignedRoleId?: number | null
  note?: string | null
}
