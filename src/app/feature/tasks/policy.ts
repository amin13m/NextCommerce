import type { TaskStatus } from "./types"
import { TASK_TRANSITIONS } from "./types"

/**
 * How a task may be closed. This is deliberately separate from the generic
 * status workflow: a task that represents a real business operation must only
 * be completed once that operation has actually succeeded.
 */
export type TaskCompletionMode =
  | "manual"
  | "business"
  | "verification"

export type TaskCompletionPolicy = {
  mode: TaskCompletionMode
  /** Human readable explanation shown in the task UI. */
  description: string
  /** Automatic completion rule id, used in task_history.metadata. */
  rule?: string
  /** A reason is required before the task can be completed manually. */
  requiresReason?: boolean
  /** The task should be completed from a task-specific operation panel. */
  operation?:
    | "order_review"
    | "fulfillment_assignment"
    | "courier_assignment"
    | "courier_delivery"
    | "cod_collection"
    | "refund_review"
    | "inventory_receipt"
}

type TaskPolicyShape = {
  type: string
  relatedType: string | null
}

/**
 * Resolve the completion policy for a task.
 *
 * - manual: an authorized user can close it through the generic status form.
 * - verification: human verification is required; manual completion is allowed
 *   but the UI records the reason.
 * - business: only the owning business event (or an explicit administrative
 *   override) may complete the task.
 */
export function getTaskCompletionPolicy(
  task: TaskPolicyShape
): TaskCompletionPolicy {
  if (task.type === "refund_review") {
    if (task.relatedType === "payment") {
      return {
        mode: "verification",
        description:
          "این وظیفه تأیید مالی بازگشت وجه است و تنها پس از بررسی همکار مالی بسته می‌شود.",
        requiresReason: true,
        operation: "refund_review",
      }
    }

    return {
      mode: "business",
      description:
        "این وظیفه پس از انجام موفق بازگشت وجه سفارش به‌صورت خودکار بسته می‌شود.",
      rule: "payment.refunded",
      operation: "refund_review",
    }
  }

  if (task.type === "inventory_receive" || task.type === "inventory_receipt") {
    if (
      task.type === "inventory_receipt" ||
      task.relatedType === "inventory_receipt"
    ) {
      return {
        mode: "business",
        description:
          "این وظیفه تنها پس از تأیید واقعی رسید انبار بسته می‌شود.",
        rule: "inventory.receipt.confirmed",
        operation: "inventory_receipt",
      }
    }

    return {
      mode: "verification",
      description:
        "این وظیفه از رسیدهای قدیمی است. پس از تطبیق موجودی، بستن آن با ثبت دلیل مجاز است.",
      requiresReason: true,
      operation: "inventory_receipt",
    }
  }

  switch (task.type) {
    case "order_review":
      return {
        mode: "business",
        description:
          "این وظیفه پس از تأیید یا پرداخت سفارش به‌صورت خودکار بسته می‌شود.",
        rule: "order.confirmed",
        operation: "order_review",
      }
    case "order_fulfillment":
      return {
        mode: "business",
        description:
          "این وظیفه پس از ارسال سفارش و تکمیل آماده‌سازی به‌صورت خودکار بسته می‌شود.",
        rule: "order.shipped",
        operation: "fulfillment_assignment",
      }
    case "courier_assignment":
      return {
        mode: "business",
        description:
          "این وظیفه پس از تخصیص واقعی پیک به سفارش بسته می‌شود.",
        rule: "fulfillment.courier_assigned",
        operation: "courier_assignment",
      }
    case "courier_delivery":
      return {
        mode: "business",
        description:
          "این وظیفه پس از ثبت تحویل موفق سفارش بسته می‌شود. تحویل ناموفق، وظیفه را تکمیل نمی‌کند.",
        rule: "order.delivered",
        operation: "courier_delivery",
      }
    case "cod_collection":
      return {
        mode: "business",
        description:
          "این وظیفه پس از ثبت و تأیید دریافت وجه COD بسته می‌شود.",
        rule: "payment.cod_collected",
        operation: "cod_collection",
      }
    case "inventory_low_stock":
      return {
        mode: "business",
        description:
          "این وظیفه پس از افزایش موجودی به بالاتر از آستانه به‌صورت خودکار بسته می‌شود.",
        rule: "inventory.stock_restored",
      }
    case "delivery_failure":
      return {
        mode: "business",
        description:
          "این وظیفه پس از تحویل موفق بعدی یا تأیید صریح مسئول بسته می‌شود.",
        rule: "order.delivered",
        requiresReason: true,
      }
    case "delivery_exception":
      return {
        mode: "verification",
        description:
          "این وظیفه نیازمند بررسی صریح استثنا است و تنها با ثبت دلیل بسته می‌شود.",
        requiresReason: true,
      }
    case "payment_failure":
      return {
        mode: "verification",
        description:
          "این وظیفه بررسی خطای پرداخت است و تنها پس از تأیید وضعیت مالی بسته می‌شود.",
        requiresReason: true,
      }
    case "support_case":
      return {
        mode: "verification",
        description:
          "این پرونده پشتیبانی نیازمند تأیید انسانی است و با ثبت دلیل بسته می‌شود.",
        requiresReason: true,
      }
    default:
      return {
        mode: "manual",
        description: "این وظیفه با تأیید کاربر مجاز قابل تکمیل است.",
      }
  }
}

export function canOverrideCompletion(user: {
  isSuperAdmin: boolean
  permissions: string[]
}): boolean {
  return (
    user.isSuperAdmin || user.permissions.includes("tasks.manage_all")
  )
}

export function canReopenTasks(user: {
  isSuperAdmin: boolean
  permissions: string[]
}): boolean {
  return (
    canOverrideCompletion(user) ||
    user.permissions.includes("tasks.reopen")
  )
}

/* ==========================================================================
   EXECUTION PERMISSIONS
   --------------------------------------------------------------------------
   Assignment permission (tasks.assign / tasks.reassign / tasks.unassign) is
   intentionally separate from the permission required to carry out the work.
   A task may only be handed to a user or role that can perform its business
   operation; otherwise it is queued for someone who cannot finish it.
   ========================================================================== */

/**
 * Permissions that allow a task's business operation to be performed. A task
 * type that has no business operation is executable with tasks.manage, which
 * is the permission required to move it through the status workflow.
 */
export const TASK_EXECUTION_PERMISSIONS: Record<string, string[]> = {
  order_review: ["orders.process", "orders.approve"],
  order_fulfillment: ["fulfillment.manage", "orders.process"],
  courier_assignment: ["fulfillment.assign", "orders.assign"],
  courier_delivery: [
    "courier.update",
    "shipping.update_status",
    "orders.process",
  ],
  cod_collection: ["payments.collect"],
  refund_review: ["payments.refund"],
  inventory_receive: ["inventory.receive"],
  inventory_receipt: ["inventory.receive"],
  delivery_failure: ["shipping.update_status", "orders.process"],
  delivery_exception: ["tasks.manage"],
  payment_failure: ["tasks.manage"],
  support_case: ["tasks.manage"],
  custom: ["tasks.manage"],
}

export function getTaskExecutionPermissions(task: { type: string }): string[] {
  return TASK_EXECUTION_PERMISSIONS[task.type] ?? ["tasks.manage"]
}

/* ==========================================================================
   AUTOMATIC ASSIGNMENT
   --------------------------------------------------------------------------
   Business events create tasks for a role, not for a person. That role must be
   able to perform the work it receives, otherwise the task is queued for
   someone who cannot finish it (the original `delivery_failure` defect: the
   task was handed to `customer_support`, which holds none of its execution
   permissions). The role key of every automatic assignment lives here so
   `events.ts` and the regression test share one source of truth.
   ========================================================================== */

/**
 * Role that receives each automatically created task type. Each role listed
 * here must hold at least one of `TASK_EXECUTION_PERMISSIONS[type]`; this
 * invariant is enforced by `scripts/task-integrity-test.ts` for every entry.
 */
export const TASK_AUTO_ASSIGNMENT_ROLE_KEYS = {
  order_review: "admin_manager",
  order_fulfillment: "fulfillment_staff",
  courier_assignment: "fulfillment_staff",
  courier_delivery: "courier",
  cod_collection: "finance_manager",
  refund_review: "finance_manager",
  payment_failure: "finance_manager",
  inventory_low_stock: "inventory_manager",
  inventory_receive: "warehouse_staff",
  /*
   * A failed delivery is resolved by recording the successful delivery, which
   * needs `shipping.update_status` or `orders.process`. `fulfillment_staff`
   * owns delivery follow-up and holds both; `customer_support` holds neither.
   */
  delivery_failure: "fulfillment_staff",
  delivery_exception: "admin_manager",
  support_case: "customer_support",
} as const satisfies Record<string, string>

export type AutoAssignedTaskType =
  keyof typeof TASK_AUTO_ASSIGNMENT_ROLE_KEYS

type TaskExecutionSubject = {
  isSuperAdmin: boolean
  permissions: string[]
}

/**
 * `tasks.manage_all` is the documented administrative override, so it counts
 * as execution capability for every task type, exactly like the business
 * action gate.
 */
export function canExecuteTask(
  task: { type: string },
  user: TaskExecutionSubject
): boolean {
  if (user.isSuperAdmin) return true
  if (user.permissions.includes("tasks.manage_all")) return true
  return getTaskExecutionPermissions(task).some((permission) =>
    user.permissions.includes(permission)
  )
}

/**
 * The status choices that may be offered for a task. Business-owned completion
 * is removed unless the actor has an explicit override permission.
 */
export function getAllowedTaskTransitions(input: {
  status: TaskStatus
  type: string
  relatedType: string | null
  canReopen: boolean
  canOverrideCompletion: boolean
}): TaskStatus[] {
  if (input.status === "completed") {
    return input.canReopen ? ["in_progress"] : []
  }

  if (input.status === "cancelled") return []

  const policy = getTaskCompletionPolicy({
    type: input.type,
    relatedType: input.relatedType,
  })

  return TASK_TRANSITIONS[input.status].filter((status) => {
    if (status !== "completed") return true
    if (policy.mode === "business") return input.canOverrideCompletion
    return true
  })
}
