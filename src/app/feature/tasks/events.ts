import { and, eq, inArray, isNull } from "drizzle-orm"

import { db } from "@/db"
import {
  productVariants,
  products,
  roles,
  storeSettings,
  taskHistory,
  tasks,
} from "@/db/schema"

import { insertNotificationTx } from "@/app/feature/notifications/repository"

import { TASK_AUTO_ASSIGNMENT_ROLE_KEYS } from "./policy"
import {
  closeOpenTasksForEntityTx,
  closeTasksByDedupeKeyTx,
  insertTaskTx,
  syncTaskAssignmentByDedupeKeyTx,
} from "./repository"
import {
  OPEN_TASK_STATUSES,
  type TaskCreationInput,
} from "./types"

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

/* ==========================================================================
   HELPERS
   ========================================================================== */

function roleIdByKeyTx(tx: DbTx, key: string): number | null {
  const row = tx
    .select({ id: roles.id })
    .from(roles)
    .where(and(eq(roles.key, key), isNull(roles.deletedAt)))
    .get()

  return row?.id ?? null
}

function completeTaskByDedupeKeyTx(
  tx: DbTx,
  dedupeKey: string,
  actorId: number | null,
  note: string,
  metadata: {
    rule: string
    entityType?: string | null
    entityId?: number | null
    [key: string]: unknown
  } = { rule: "business.operation_succeeded" }
) {
  const open = tx
    .select({ id: tasks.id, status: tasks.status })
    .from(tasks)
    .where(
      and(
        eq(tasks.dedupeKey, dedupeKey),
        inArray(tasks.status, OPEN_TASK_STATUSES)
      )
    )
    .all()

  if (open.length === 0) return 0

  const now = new Date()

  for (const task of open) {
    tx.update(tasks)
      .set({
        status: "completed",
        completedAt: now,
        completedBy: actorId,
        updatedAt: now,
      })
      .where(and(eq(tasks.id, task.id), eq(tasks.status, task.status)))
      .run()

    tx.insert(taskHistory)
      .values({
        taskId: task.id,
        eventType: "completed",
        fromStatus: task.status,
        toStatus: "completed",
        actorId,
        note,
        metadata: JSON.stringify({
          source: "automatic",
          reason: note,
          ...metadata,
        }),
        createdAt: now,
      })
      .run()
  }

  return open.length
}

/**
 * Completes any open "receive stock" follow-up for a product or variant once a
 * real inventory receipt has been confirmed. The task is evidence for an
 * operation, not an operation itself, so the confirmation event owns closure.
 */
function completeReceiveTasksForEntityTx(
  tx: DbTx,
  entityType: "product" | "product_variant",
  entityId: number,
  actorId: number | null,
  note: string
) {
  const open = tx
    .select({ id: tasks.id, status: tasks.status })
    .from(tasks)
    .where(
      and(
        eq(tasks.type, "inventory_receive"),
        eq(tasks.relatedType, entityType),
        eq(tasks.relatedId, entityId),
        inArray(tasks.status, OPEN_TASK_STATUSES)
      )
    )
    .all()

  if (open.length === 0) return 0

  const now = new Date()

  for (const task of open) {
    tx.update(tasks)
      .set({
        status: "completed",
        completedAt: now,
        completedBy: actorId,
        updatedAt: now,
      })
      .where(and(eq(tasks.id, task.id), eq(tasks.status, task.status)))
      .run()

    tx.insert(taskHistory)
      .values({
        taskId: task.id,
        eventType: "completed",
        fromStatus: task.status,
        toStatus: "completed",
        actorId,
        note,
        metadata: JSON.stringify({
          source: "automatic",
          rule: "inventory.receipt.confirmed",
          reason: note,
          entityType,
          entityId,
        }),
        createdAt: now,
      })
      .run()
  }

  return open.length
}

function hasTaskWithDedupeKeyTx(tx: DbTx, dedupeKey: string): boolean {
  return Boolean(
    tx
      .select({ id: tasks.id })
      .from(tasks)
      .where(eq(tasks.dedupeKey, dedupeKey))
      .get()
  )
}

function createTaskWithNotificationTx(
  tx: DbTx,
  roleKey: string,
  task: TaskCreationInput,
  notification: {
    type: string
    title: string
    body: string
    priority?: "low" | "normal" | "high" | "urgent"
    href?: string | null
    entityType?: string | null
    entityId?: number | null
    /** Direct recipient. Takes precedence over the role audience. */
    userId?: number | null
  },
  options?: { allowRecurrence?: boolean }
): number | null {
  const roleId = roleIdByKeyTx(tx, roleKey)

  if (!roleId) return null

  /*
   * One-shot business events (order review, payment/refund follow-up, support
   * cases) must not be re-created when a handler is retried after the previous
   * task reached a terminal state. State-based inventory work explicitly opts
   * into recurrence so a new low-stock cycle can create a fresh task.
   */
  if (
    !options?.allowRecurrence &&
    task.dedupeKey &&
    hasTaskWithDedupeKeyTx(tx, task.dedupeKey)
  ) {
    return null
  }

  const taskId = insertTaskTx(tx, {
    ...task,
    assignedRoleId: task.assignedRoleId ?? roleId,
  })

  if (!taskId) return null

  /*
   * Notification dedupe is tied to the task id. The task itself is idempotent
   * while open, while a genuinely new recurrence creates a new task (and thus
   * a new notification) after the previous one is completed.
   */
  insertNotificationTx(tx, {
    roleId: notification.userId ? null : roleId,
    userId: notification.userId ?? null,
    type: notification.type,
    title: notification.title,
    body: notification.body,
    priority: notification.priority ?? task.priority ?? "normal",
    href: notification.href ?? null,
    entityType: notification.entityType ?? task.relatedType ?? null,
    entityId: notification.entityId ?? task.relatedId ?? null,
    dedupeKey: `task:${taskId}`,
  })

  return taskId
}

function notifyRoleTx(
  tx: DbTx,
  roleKey: string,
  input: {
    type: string
    title: string
    body: string
    priority?: "low" | "normal" | "high" | "urgent"
    href?: string | null
    entityType?: string | null
    entityId?: number | null
    dedupeKey: string
  }
) {
  const roleId = roleIdByKeyTx(tx, roleKey)
  if (!roleId) return

  insertNotificationTx(tx, { ...input, roleId })
}

function lowStockThresholdTx(tx: DbTx): number {
  const row = tx
    .select({ value: storeSettings.value })
    .from(storeSettings)
    .where(eq(storeSettings.key, "inventory.lowStockThreshold"))
    .get()

  if (!row?.value) return 10

  try {
    const parsed = JSON.parse(row.value)
    return typeof parsed === "number" ? parsed : 10
  } catch {
    return 10
  }
}

function generateLowStockTasksTx(
  tx: DbTx,
  productIds: number[]
): number {
  const unique = Array.from(new Set(productIds))
  if (unique.length === 0) return 0

  const threshold = lowStockThresholdTx(tx)

  const rows = tx
    .select({
      id: products.id,
      name: products.name,
      sku: products.sku,
      stock: products.stock,
    })
    .from(products)
    .where(
      and(inArray(products.id, unique), isNull(products.deletedAt))
    )
    .all()
    .filter((product) => product.stock <= threshold)

  let created = 0

  for (const product of rows) {
    const taskId = createTaskWithNotificationTx(
      tx,
      TASK_AUTO_ASSIGNMENT_ROLE_KEYS.inventory_low_stock,
      {
        type: "inventory_low_stock",
        title: `کمبود موجودی «${product.name}»`,
        description:
          product.stock <= 0
            ? `موجودی «${product.name}» (${product.sku}) به پایان رسیده است.`
            : `موجودی «${product.name}» (${product.sku}) به ${product.stock} رسیده و کمتر از آستانه ${threshold} است.`,
        priority: product.stock <= 0 ? "urgent" : "high",
        relatedType: "product",
        relatedId: product.id,
        dedupeKey: `inventory:low:${product.id}`,
      },
      {
        type: "inventory.low_stock",
        title: "هشدار موجودی",
        body: `«${product.name}» نیازمند تأمین موجودی است.`,
        priority: product.stock <= 0 ? "urgent" : "high",
        href: `/admin/inventory/${product.id}`,
        entityType: "product",
        entityId: product.id,
      },
      { allowRecurrence: true }
    )

    if (taskId) created += 1
  }

  /* Variant-level stock must alert independently from the base product. */
  const variants = tx
    .select({
      id: productVariants.id,
      productId: products.id,
      productName: products.name,
      sku: productVariants.sku,
      color: productVariants.color,
      size: productVariants.size,
      stock: productVariants.stock,
    })
    .from(productVariants)
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(
      and(
        inArray(productVariants.productId, unique),
        eq(productVariants.isActive, true),
        isNull(products.deletedAt)
      )
    )
    .all()
    .filter(
      (variant) =>
        variant.stock !== null && Number(variant.stock) <= threshold
    )

  for (const variant of variants) {
    const label =
      [variant.color, variant.size].filter(Boolean).join(" / ") ||
      variant.sku ||
      `#${variant.id}`
    const stock = Number(variant.stock ?? 0)

    const taskId = createTaskWithNotificationTx(
      tx,
      TASK_AUTO_ASSIGNMENT_ROLE_KEYS.inventory_low_stock,
      {
        type: "inventory_low_stock",
        title: `کمبود موجودی تنوع «${variant.productName}»`,
        description:
          stock <= 0
            ? `موجودی تنوع ${label} به پایان رسیده است.`
            : `موجودی تنوع ${label} به ${stock} رسیده و کمتر از آستانه ${threshold} است.`,
        priority: stock <= 0 ? "urgent" : "high",
        relatedType: "product_variant",
        relatedId: variant.id,
        dedupeKey: `inventory:low:variant:${variant.id}`,
      },
      {
        type: "inventory.low_stock",
        title: "هشدار موجودی تنوع",
        body: `«${variant.productName}» (${label}) نیازمند تأمین موجودی است.`,
        priority: stock <= 0 ? "urgent" : "high",
        href: `/admin/products/${variant.productId}/edit`,
        entityType: "product_variant",
        entityId: variant.id,
      },
      { allowRecurrence: true }
    )

    if (taskId) created += 1
  }

  return created
}

/* ==========================================================================
   ORDER EVENTS
   ========================================================================== */

export function onOrderCreatedTx(
  tx: DbTx,
  input: {
    orderId: number
    customerName: string
    total: number
    itemCount: number
    productIds: number[]
  }
) {
  createTaskWithNotificationTx(
    tx,
    TASK_AUTO_ASSIGNMENT_ROLE_KEYS.order_review,
    {
      type: "order_review",
      title: `بررسی سفارش #ORD-${input.orderId}`,
      description: `سفارش ${input.customerName} با ${input.itemCount} قلم کالا و مبلغ ${input.total} ثبت شد و نیازمند بررسی/تأیید است.`,
      priority: "high",
      relatedType: "order",
      relatedId: input.orderId,
      dueDate: new Date(Date.now() + 2 * 60 * 60 * 1000),
      dedupeKey: `order:${input.orderId}:review`,
    },
    {
      type: "order.created",
      title: "سفارش جدید",
      body: `سفارش #ORD-${input.orderId} برای بررسی ثبت شد.`,
      priority: "high",
      href: `/admin/orders/${input.orderId}`,
      entityType: "order",
      entityId: input.orderId,
    }
  )

  generateLowStockTasksTx(tx, input.productIds)
}

export function ensureOrderFulfillmentTaskTx(
  tx: DbTx,
  input: { orderId: number; eventType?: "order.paid" | "order.processing" }
): number | null {
  return createTaskWithNotificationTx(
    tx,
    TASK_AUTO_ASSIGNMENT_ROLE_KEYS.order_fulfillment,
    {
      type: "order_fulfillment",
      title: `آماده‌سازی سفارش #ORD-${input.orderId}`,
      description:
        "اقلام سفارش را جمع‌آوری، بسته‌بندی و برای ارسال آماده کنید.",
      priority: "high",
      relatedType: "order",
      relatedId: input.orderId,
      dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
      dedupeKey: `order:${input.orderId}:fulfillment`,
    },
    {
      type: input.eventType ?? "order.paid",
      title: "سفارش آماده پردازش است",
      body: `سفارش #ORD-${input.orderId} برای آماده‌سازی به صف وظایف اضافه شد.`,
      priority: "high",
      href: `/admin/orders/${input.orderId}`,
      entityType: "order",
      entityId: input.orderId,
    }
  )
}

export function ensureCourierAssignmentTaskTx(
  tx: DbTx,
  input: { orderId: number }
): number | null {
  return createTaskWithNotificationTx(
    tx,
    TASK_AUTO_ASSIGNMENT_ROLE_KEYS.courier_assignment,
    {
      type: "courier_assignment",
      title: `تخصیص پیک برای سفارش #ORD-${input.orderId}`,
      description:
        "پس از بسته‌بندی، پیک مناسب را به سفارش تخصیص دهید و زمان تحویل را هماهنگ کنید.",
      priority: "normal",
      relatedType: "order",
      relatedId: input.orderId,
      dueDate: new Date(Date.now() + 36 * 60 * 60 * 1000),
      dedupeKey: `order:${input.orderId}:courier_assignment`,
    },
    {
      type: "order.processing",
      title: "نیاز به تخصیص پیک",
      body: `برای سفارش #ORD-${input.orderId} پیک تعیین نشده است.`,
      priority: "normal",
      href: `/admin/orders/${input.orderId}`,
      entityType: "order",
      entityId: input.orderId,
    }
  )
}

export function ensureOrderFulfillmentTasksTx(
  tx: DbTx,
  input: { orderId: number; eventType?: "order.paid" | "order.processing" }
) {
  ensureOrderFulfillmentTaskTx(tx, input)
  ensureCourierAssignmentTaskTx(tx, input)
}

export function onOrderConfirmedTx(
  tx: DbTx,
  input: {
    orderId: number
    actorId: number | null
    eventType?: "order.paid" | "order.processing"
  }
) {
  completeTaskByDedupeKeyTx(
    tx,
    `order:${input.orderId}:review`,
    input.actorId,
    "سفارش تأیید شد و وظیفه بررسی بسته شد.",
    { rule: "order.confirmed", entityType: "order", entityId: input.orderId }
  )

  ensureOrderFulfillmentTasksTx(tx, {
    orderId: input.orderId,
    eventType: input.eventType,
  })
}

export function onOrderShippedTx(
  tx: DbTx,
  input: {
    orderId: number
    actorId: number | null
    paymentMethod: "cod" | "online"
  }
) {
  completeTaskByDedupeKeyTx(
    tx,
    `order:${input.orderId}:fulfillment`,
    input.actorId,
    "سفارش ارسال شد و وظیفه آماده‌سازی بسته شد.",
    { rule: "order.shipped", entityType: "order", entityId: input.orderId }
  )

  /*
   * A shipment can be recorded directly by an administrator without going
   * through the courier-assignment screen. In that case the assignment task is
   * obsolete and must not stay open forever.
   */
  completeTaskByDedupeKeyTx(
    tx,
    `order:${input.orderId}:courier_assignment`,
    input.actorId,
    "سفارش ارسال شد و وظیفه تخصیص پیک بسته شد.",
    { rule: "order.shipped", entityType: "order", entityId: input.orderId }
  )

  createTaskWithNotificationTx(
    tx,
    TASK_AUTO_ASSIGNMENT_ROLE_KEYS.courier_delivery,
    {
      type: "courier_delivery",
      title: `تحویل سفارش #ORD-${input.orderId}`,
      description:
        "سفارش به پیک تحویل داده شده است. وضعیت تحویل را ثبت کنید.",
      priority: "high",
      relatedType: "order",
      relatedId: input.orderId,
      dueDate: new Date(Date.now() + 48 * 60 * 60 * 1000),
      dedupeKey: `order:${input.orderId}:delivery`,
    },
    {
      type: "order.shipped",
      title: "سفارش ارسال شد",
      body: `سفارش #ORD-${input.orderId} در مسیر تحویل است.`,
      priority: "high",
      href: `/admin/orders/${input.orderId}`,
      entityType: "order",
      entityId: input.orderId,
    }
  )

  if (input.paymentMethod === "cod") {
    createTaskWithNotificationTx(
      tx,
      TASK_AUTO_ASSIGNMENT_ROLE_KEYS.cod_collection,
      {
        type: "cod_collection",
        title: `وصول وجه COD سفارش #ORD-${input.orderId}`,
        description:
          "پس از تحویل، دریافت وجه نقد سفارش را ثبت کنید.",
        priority: "high",
        relatedType: "order",
        relatedId: input.orderId,
        dueDate: new Date(Date.now() + 72 * 60 * 60 * 1000),
        dedupeKey: `order:${input.orderId}:cod_collection`,
      },
      {
        type: "order.shipped",
        title: "پیگیری وصول COD",
        body: `وجه سفارش #ORD-${input.orderId} هنوز دریافت نشده است.`,
        priority: "high",
        href: `/admin/orders/${input.orderId}`,
        entityType: "order",
        entityId: input.orderId,
      }
    )
  }
}

export function onOrderDeliveredTx(
  tx: DbTx,
  input: { orderId: number; actorId: number | null }
) {
  completeTaskByDedupeKeyTx(
    tx,
    `order:${input.orderId}:fulfillment`,
    input.actorId,
    "تحویل سفارش ثبت شد و وظیفه آماده‌سازی بسته شد.",
    { rule: "order.delivered", entityType: "order", entityId: input.orderId }
  )
  completeTaskByDedupeKeyTx(
    tx,
    `order:${input.orderId}:courier_assignment`,
    input.actorId,
    "تحویل سفارش ثبت شد و وظیفه تخصیص پیک بسته شد.",
    { rule: "order.delivered", entityType: "order", entityId: input.orderId }
  )
  completeTaskByDedupeKeyTx(
    tx,
    `order:${input.orderId}:delivery`,
    input.actorId,
    "تحویل سفارش ثبت شد.",
    { rule: "order.delivered", entityType: "order", entityId: input.orderId }
  )
  completeTaskByDedupeKeyTx(
    tx,
    `order:${input.orderId}:delivery_failure`,
    input.actorId,
    "تحویل موفق بعدی ثبت شد و وظیفه پیگیری تحویل ناموفق بسته شد.",
    { rule: "order.delivered", entityType: "order", entityId: input.orderId }
  )
  completeTaskByDedupeKeyTx(
    tx,
    `order:${input.orderId}:exception`,
    input.actorId,
    "تحویل سفارش انجام شد و استثنای مرتبط بسته شد.",
    { rule: "order.delivered", entityType: "order", entityId: input.orderId }
  )
}

export function onOrderCancelledTx(
  tx: DbTx,
  input: {
    orderId: number
    actorId: number | null
    customerInitiated: boolean
    wasPaid: boolean
  }
) {
  closeOpenTasksForEntityTx(
    tx,
    "order",
    input.orderId,
    input.actorId,
    "سفارش لغو شد و وظیفه باز مرتبط بسته شد.",
    ["support_case", "refund_review"]
  )

  notifyRoleTx(tx, "admin_manager", {
    type: "order.cancelled",
    title: "سفارش لغو شد",
    body: `سفارش #ORD-${input.orderId} لغو شد.`,
    priority: "normal",
    href: `/admin/orders/${input.orderId}`,
    entityType: "order",
    entityId: input.orderId,
    dedupeKey: `notif:order:${input.orderId}:cancelled`,
  })

  if (input.customerInitiated) {
    /*
     * There is no ticket/message table in this phase, so a customer
     * cancellation request is the canonical customer-support event. The
     * support case keeps the customer-facing follow-up separate from the
     * finance refund task.
     */
    createTaskWithNotificationTx(
      tx,
      TASK_AUTO_ASSIGNMENT_ROLE_KEYS.support_case,
      {
        type: "support_case",
        title: `پیگیری درخواست لغو سفارش #ORD-${input.orderId}`,
        description:
          "مشتری درخواست لغو سفارش را ثبت کرده است. نتیجه را به مشتری اطلاع دهید.",
        priority: "normal",
        relatedType: "order",
        relatedId: input.orderId,
        dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
        dedupeKey: `order:${input.orderId}:support_cancel`,
      },
      {
        type: "order.cancelled",
        title: "درخواست لغو مشتری",
        body: `درخواست لغو سفارش #ORD-${input.orderId} نیازمند پیگیری پشتیبانی است.`,
        priority: "normal",
        href: `/admin/orders/${input.orderId}`,
        entityType: "order",
        entityId: input.orderId,
      }
    )
  }

  /*
   * Any canceled paid order (customer or admin initiated) needs a finance
   * refund review. The task is order-level and resolves when the gateway
   * refund succeeds; a separate payment-level review is created by onRefundTx.
   */
  if (input.wasPaid) {
    createTaskWithNotificationTx(
      tx,
      TASK_AUTO_ASSIGNMENT_ROLE_KEYS.refund_review,
      {
        type: "refund_review",
        title: `بررسی بازگشت وجه سفارش #ORD-${input.orderId}`,
        description:
          "سفارش پرداخت‌شده لغو شد. وضعیت بازگشت وجه را تأیید کنید.",
        priority: "high",
        relatedType: "order",
        relatedId: input.orderId,
        dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
        dedupeKey: `order:${input.orderId}:refund_review`,
      },
      {
        type: "payment.refunded",
        title: "بازگشت وجه نیازمند بررسی",
        body: `بازگشت وجه سفارش #ORD-${input.orderId} را بررسی کنید.`,
        priority: "high",
        href: `/admin/payments`,
        entityType: "order",
        entityId: input.orderId,
      }
    )
  }
}

/* ==========================================================================
   PAYMENT EVENTS
   ========================================================================== */

export function onPaymentFailedTx(
  tx: DbTx,
  input: {
    orderId: number
    paymentId: number
    amount: number
    message: string
  }
) {
  createTaskWithNotificationTx(
    tx,
    TASK_AUTO_ASSIGNMENT_ROLE_KEYS.payment_failure,
    {
      type: "payment_failure",
      title: `پیگیری خطای پرداخت سفارش #ORD-${input.orderId}`,
      description: input.message,
      priority: "urgent",
      relatedType: "payment",
      relatedId: input.paymentId,
      dueDate: new Date(Date.now() + 4 * 60 * 60 * 1000),
      dedupeKey: `payment:${input.paymentId}:failure`,
    },
    {
      type: "payment.failed",
      title: "خطای پرداخت",
      body: `پرداخت سفارش #ORD-${input.orderId} ناموفق بود.`,
      priority: "urgent",
      href: `/admin/payments/${input.paymentId}`,
      entityType: "payment",
      entityId: input.paymentId,
    }
  )
}

export function onRefundTx(
  tx: DbTx,
  input: {
    orderId: number
    paymentId: number
    amount: number
    message: string
  }
) {
  completeTaskByDedupeKeyTx(
    tx,
    `order:${input.orderId}:refund_review`,
    null,
    "بازگشت وجه سفارش با موفقیت انجام شد و وظیفه بررسی بازگشت وجه سفارش بسته شد.",
    {
      rule: "payment.refunded",
      entityType: "order",
      entityId: input.orderId,
    }
  )

  createTaskWithNotificationTx(
    tx,
    TASK_AUTO_ASSIGNMENT_ROLE_KEYS.refund_review,
    {
      type: "refund_review",
      title: `تأیید بازگشت وجه پرداخت #${input.paymentId}`,
      description: input.message,
      priority: "high",
      relatedType: "payment",
      relatedId: input.paymentId,
      dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
      dedupeKey: `payment:${input.paymentId}:refund`,
    },
    {
      type: "payment.refunded",
      title: "بازگشت وجه انجام شد",
      body: `پرداخت سفارش #ORD-${input.orderId} بازگردانده شد و نیازمند تأیید مالی است.`,
      priority: "high",
      href: `/admin/payments/${input.paymentId}`,
      entityType: "payment",
      entityId: input.paymentId,
    }
  )
}

export function onCodCollectedTx(
  tx: DbTx,
  input: { orderId: number; paymentId: number; amount: number }
) {
  completeTaskByDedupeKeyTx(
    tx,
    `order:${input.orderId}:cod_collection`,
    null,
    "وجه COD دریافت و ثبت شد.",
    {
      rule: "payment.cod_collected",
      entityType: "payment",
      entityId: input.paymentId,
    }
  )

  notifyRoleTx(tx, "finance_manager", {
    type: "payment.cod_collected",
    title: "وصول وجه COD ثبت شد",
    body: `وجه سفارش #ORD-${input.orderId} به مبلغ ${input.amount} دریافت شد.`,
    priority: "normal",
    href: `/admin/payments/${input.paymentId}`,
    entityType: "payment",
    entityId: input.paymentId,
    dedupeKey: `notif:payment:${input.paymentId}:cod`,
  })
}

/* ==========================================================================
   INVENTORY EVENTS
   ========================================================================== */

export function onInventoryAdjustedTx(
  tx: DbTx,
  input: {
    productId: number
    productName: string
    before: number
    after: number
    mode: "set" | "increment" | "decrement"
    /** Do not create a new receive task for this increment (cancellation restore). */
    suppressReceiveTask?: boolean
    /** The increment comes from a confirmed receipt and closes existing receipt tasks. */
    confirmedReceipt?: boolean
  }
) {
  const threshold = lowStockThresholdTx(tx)

  if (input.mode === "increment") {
    if (input.confirmedReceipt) {
      completeReceiveTasksForEntityTx(
        tx,
        "product",
        input.productId,
        null,
        "رسید کالا تأیید شد و وظیفه پیگیری رسید بسته شد."
      )
    } else if (!input.suppressReceiveTask) {
      createTaskWithNotificationTx(
        tx,
        TASK_AUTO_ASSIGNMENT_ROLE_KEYS.inventory_receive,
        {
          type: "inventory_receive",
          title: `رسید کالای «${input.productName}»`,
          description: `موجودی از ${input.before} به ${input.after} افزایش یافت. رسید فیزیکی و محل نگهداری را ثبت کنید.`,
          priority: "normal",
          relatedType: "product",
          relatedId: input.productId,
          dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
          dedupeKey: `inventory:receive:${input.productId}:${input.after}`,
        },
        {
          type: "inventory.received",
          title: "رسید کالا",
          body: `رسید «${input.productName}» نیازمند ثبت در انبار است.`,
          priority: "normal",
          href: `/admin/inventory/${input.productId}`,
          entityType: "product",
          entityId: input.productId,
        },
        { allowRecurrence: true }
      )
    }
  }

  if (input.after > threshold) {
    completeTaskByDedupeKeyTx(
      tx,
      `inventory:low:${input.productId}`,
      null,
      "موجودی به بالاتر از آستانه رسید و هشدار کمبود بسته شد.",
      {
        rule: "inventory.stock_restored",
        entityType: "product",
        entityId: input.productId,
        stock: input.after,
        threshold,
      }
    )
    return
  }

  generateLowStockTasksTx(tx, [input.productId])
}

/**
 * Variant stock has its own aggregate/warehouse allocation. Reuse the product
 * low-stock generator (which also inspects active variants) and emit a
 * receiving task for stock-in operations.
 */
export function onVariantInventoryAdjustedTx(
  tx: DbTx,
  input: {
    productId: number
    variantId: number
    productName: string
    before: number
    after: number
    mode: "set" | "increment" | "decrement"
    /** Do not create a new receive task for this increment (cancellation restore). */
    suppressReceiveTask?: boolean
    /** The increment comes from a confirmed receipt and closes existing receipt tasks. */
    confirmedReceipt?: boolean
  }
) {
  const variant = tx
    .select({
      id: productVariants.id,
      sku: productVariants.sku,
      color: productVariants.color,
      size: productVariants.size,
      stock: productVariants.stock,
    })
    .from(productVariants)
    .where(eq(productVariants.id, input.variantId))
    .get()

  const label =
    [variant?.color, variant?.size].filter(Boolean).join(" / ") ||
    variant?.sku ||
    `#${input.variantId}`

  if (input.mode === "increment") {
    if (input.confirmedReceipt) {
      completeReceiveTasksForEntityTx(
        tx,
        "product_variant",
        input.variantId,
        null,
        "رسید کالای تنوع تأیید شد و وظیفه پیگیری رسید بسته شد."
      )
    } else if (!input.suppressReceiveTask) {
      createTaskWithNotificationTx(
        tx,
        TASK_AUTO_ASSIGNMENT_ROLE_KEYS.inventory_receive,
        {
          type: "inventory_receive",
          title: `رسید کالای «${input.productName}» — ${label}`,
          description: `موجودی تنوع از ${input.before} به ${input.after} افزایش یافت. رسید فیزیکی را ثبت کنید.`,
          priority: "normal",
          relatedType: "product_variant",
          relatedId: input.variantId,
          dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
          dedupeKey: `inventory:receive:variant:${input.variantId}:${input.after}`,
        },
        {
          type: "inventory.received",
          title: "رسید کالای تنوع",
          body: `رسید «${input.productName}» (${label}) نیازمند ثبت در انبار است.`,
          priority: "normal",
          href: `/admin/inventory/variants/${input.variantId}`,
          entityType: "product_variant",
          entityId: input.variantId,
        },
        { allowRecurrence: true }
      )
    }
  }

  const threshold = lowStockThresholdTx(tx)
  const after = Number(variant?.stock ?? input.after)

  if (after > threshold) {
    completeTaskByDedupeKeyTx(
      tx,
      `inventory:low:variant:${input.variantId}`,
      null,
      "موجودی تنوع به بالاتر از آستانه رسید و هشدار کمبود بسته شد.",
      {
        rule: "inventory.stock_restored",
        entityType: "product_variant",
        entityId: input.variantId,
        stock: after,
        threshold,
      }
    )
    return
  }

  generateLowStockTasksTx(tx, [input.productId])
}

/* ==========================================================================
   FULFILLMENT EVENTS
   ========================================================================== */

export function onFulfillmentAssignedTx(
  tx: DbTx,
  input: {
    fulfillmentId: number
    orderId: number
    status: string
    assignedUserId: number | null
    courierId: number | null
    actorId: number | null
  }
) {
  if (input.assignedUserId) {
    createTaskWithNotificationTx(
      tx,
      TASK_AUTO_ASSIGNMENT_ROLE_KEYS.order_fulfillment,
      {
        type: "order_fulfillment",
        title: `آماده‌سازی سفارش #ORD-${input.orderId}`,
        description:
          "این سفارش به شما تخصیص یافته است. برداشت و بسته‌بندی را کامل کنید.",
        priority: "high",
        relatedType: "order",
        relatedId: input.orderId,
        assignedUserId: input.assignedUserId,
        dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
        dedupeKey: `order:${input.orderId}:fulfillment`,
      },
      {
        type: "fulfillment.assigned",
        title: "سفارش آماده‌سازی به شما تخصیص یافت",
        body: `آماده‌سازی سفارش #ORD-${input.orderId} به شما سپرده شد.`,
        priority: "high",
        href: `/admin/fulfillment/${input.fulfillmentId}`,
        entityType: "fulfillment",
        entityId: input.fulfillmentId,
        userId: input.assignedUserId,
      }
    )

    /*
     * The task may already exist from the order-confirmation event with a role
     * assignment. Dedupe intentionally prevents a duplicate row, so the direct
     * assignee is applied to the existing open task instead.
     */
    syncTaskAssignmentByDedupeKeyTx(
      tx,
      `order:${input.orderId}:fulfillment`,
      input.assignedUserId,
      input.actorId,
      {
        rule: "fulfillment.assigned",
        entityType: "fulfillment",
        entityId: input.fulfillmentId,
      }
    )
  }

  if (input.courierId) {
    createTaskWithNotificationTx(
      tx,
      TASK_AUTO_ASSIGNMENT_ROLE_KEYS.courier_delivery,
      {
        type: "courier_delivery",
        title: `تحویل سفارش #ORD-${input.orderId}`,
        description:
          "این مرسوله به شما تخصیص یافته است. پس از تحویل به مشتری، وضعیت را ثبت کنید.",
        priority: "high",
        relatedType: "order",
        relatedId: input.orderId,
        assignedUserId: input.courierId,
        dueDate: new Date(Date.now() + 48 * 60 * 60 * 1000),
        dedupeKey: `order:${input.orderId}:delivery`,
      },
      {
        type: "fulfillment.courier_assigned",
        title: "مرسوله جدید به شما تخصیص یافت",
        body: `تحویل سفارش #ORD-${input.orderId} به شما سپرده شد.`,
        priority: "high",
        href: `/admin/courier/${input.fulfillmentId}`,
        entityType: "fulfillment",
        entityId: input.fulfillmentId,
        userId: input.courierId,
      }
    )

    syncTaskAssignmentByDedupeKeyTx(
      tx,
      `order:${input.orderId}:delivery`,
      input.courierId,
      input.actorId,
      {
        rule: "fulfillment.courier_assigned",
        entityType: "fulfillment",
        entityId: input.fulfillmentId,
      }
    )

    /* Courier assignment is the real business event that closes this task. */
    completeTaskByDedupeKeyTx(
      tx,
      `order:${input.orderId}:courier_assignment`,
      input.actorId,
      "پیک به سفارش تخصیص یافت و وظیفه تخصیص پیک بسته شد.",
      {
        rule: "fulfillment.courier_assigned",
        entityType: "fulfillment",
        entityId: input.fulfillmentId,
        courierId: input.courierId,
      }
    )
  }
}

export function onFulfillmentFailedTx(
  tx: DbTx,
  input: {
    fulfillmentId: number
    orderId: number
    reason: string
    actorId: number | null
  }
) {
  createTaskWithNotificationTx(
    tx,
    TASK_AUTO_ASSIGNMENT_ROLE_KEYS.delivery_failure,
    {
      type: "delivery_failure",
      title: `پیگیری تحویل ناموفق سفارش #ORD-${input.orderId}`,
      description: `تحویل ناموفق بود. دلیل ثبت‌شده: ${input.reason}. با مشتری هماهنگ کنید.`,
      priority: "urgent",
      relatedType: "order",
      relatedId: input.orderId,
      dueDate: new Date(Date.now() + 12 * 60 * 60 * 1000),
      dedupeKey: `order:${input.orderId}:delivery_failure`,
    },
    {
      type: "fulfillment.failed",
      title: "تحویل ناموفق",
      body: `تحویل سفارش #ORD-${input.orderId} ناموفق بود: ${input.reason}`,
      priority: "urgent",
      href: `/admin/fulfillment/${input.fulfillmentId}`,
      entityType: "fulfillment",
      entityId: input.fulfillmentId,
    }
  )
}

export function onFulfillmentExceptionTx(
  tx: DbTx,
  input: {
    fulfillmentId: number
    orderId: number
    reason: string
    actorId: number | null
  }
) {
  createTaskWithNotificationTx(
    tx,
    TASK_AUTO_ASSIGNMENT_ROLE_KEYS.delivery_exception,
    {
      type: "delivery_exception",
      title: `بررسی استثنای سفارش #ORD-${input.orderId}`,
      description: input.reason || "این سفارش در وضعیت استثنا قرار گرفته و نیازمند بررسی است.",
      priority: "high",
      relatedType: "order",
      relatedId: input.orderId,
      dueDate: new Date(Date.now() + 8 * 60 * 60 * 1000),
      dedupeKey: `order:${input.orderId}:exception`,
    },
    {
      type: "fulfillment.exception",
      title: "استثنا در آماده‌سازی",
      body: `سفارش #ORD-${input.orderId} نیازمند بررسی مدیر است.`,
      priority: "high",
      href: `/admin/fulfillment/${input.fulfillmentId}`,
      entityType: "fulfillment",
      entityId: input.fulfillmentId,
    }
  )
}

/* ==========================================================================
   CATALOG EVENTS
   ========================================================================== */

/**
 * Archiving a product makes every open follow-up for it obsolete. Cancellation
 * (not silent deletion) keeps the audit trail intact.
 */
export function onProductArchivedTx(
  tx: DbTx,
  input: { productId: number; actorId: number | null }
) {
  closeOpenTasksForEntityTx(
    tx,
    "product",
    input.productId,
    input.actorId,
    "محصول بایگانی شد و وظیفه باز مرتبط لغو شد.",
    [],
    { rule: "catalog.product_archived" }
  )

  closeTasksByDedupeKeyTx(
    tx,
    `inventory:low:${input.productId}`,
    input.actorId,
    "محصول بایگانی شد و هشدار کمبود موجودی لغو شد.",
    { rule: "catalog.product_archived", entityId: input.productId }
  )
}

export function onVariantDeactivatedTx(
  tx: DbTx,
  input: { productId: number; variantId: number; actorId: number | null }
) {
  closeOpenTasksForEntityTx(
    tx,
    "product_variant",
    input.variantId,
    input.actorId,
    "تنوع محصول غیرفعال شد و وظیفه باز مرتبط لغو شد.",
    [],
    { rule: "catalog.variant_deactivated", productId: input.productId }
  )

  closeTasksByDedupeKeyTx(
    tx,
    `inventory:low:variant:${input.variantId}`,
    input.actorId,
    "تنوع محصول غیرفعال شد و هشدار کمبود موجودی لغو شد.",
    {
      rule: "catalog.variant_deactivated",
      entityId: input.variantId,
      productId: input.productId,
    }
  )
}


