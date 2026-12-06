import {
  and,
  asc,
  desc,
  eq,
  like,
  or,
  sql,
  type SQL,
} from "drizzle-orm"

import { db } from "@/db"
import {
  adminLogs,
  inventoryLogs,
  orderItems,
  orderStatusHistory,
  orders,
  paymentEvents,
  payments,
  productVariants,
  products,
  users,
} from "@/db/schema"

import type {
  AdminPaymentQuery,
  PaymentEventRecord,
  PaymentStatus,
} from "./types"
import {
  onCodCollectedTx,
  onInventoryAdjustedTx,
  onOrderCancelledTx,
  onOrderConfirmedTx,
  onPaymentFailedTx,
  onRefundTx,
  onVariantInventoryAdjustedTx,
} from "@/app/feature/tasks/events"
import { applyStockChangeTx } from "@/app/feature/inventory/stock-ledger"
import { notifyOrderCustomerTx } from "@/app/feature/notifications/order-events"

/* ==========================================================================
   READ
   ========================================================================== */

export async function getPaymentByReferenceRepository(reference: string) {
  const rows = await db
    .select({
      id: payments.id,
      orderId: payments.orderId,
      amount: payments.amount,
      gateway: payments.gateway,
      status: payments.status,
      authority: payments.authority,
      transactionId: payments.transactionId,
      responseCode: payments.responseCode,
      metadata: payments.metadata,
      expiresAt: payments.expiresAt,
      verifiedAt: payments.verifiedAt,
      refundedAt: payments.refundedAt,
      createdAt: payments.createdAt,
      orderStatus: orders.status,
      orderTotal: orders.total,
      userId: orders.userId,
      stockReserved: orders.stockReserved,
    })
    .from(payments)
    .innerJoin(orders, eq(orders.id, payments.orderId))
    .where(eq(payments.authority, reference))
    .limit(1)

  return rows[0] ?? null
}

export async function getPaymentForUserRepository(
  userId: number,
  reference: string
) {
  const row = await getPaymentByReferenceRepository(reference)

  if (!row || row.userId !== userId) return null

  return row
}

/**
 * Latest payment for an order, used by task-detail business actions. The
 * operation services still re-validate the payment status before mutating it.
 */
export async function getLatestPaymentForOrderRepository(orderId: number) {
  return (
    db
      .select({
        id: payments.id,
        status: payments.status,
        gateway: payments.gateway,
        amount: payments.amount,
        authority: payments.authority,
      })
      .from(payments)
      .where(eq(payments.orderId, orderId))
      .orderBy(desc(payments.id))
      .limit(1)
      .get() ?? null
  )
}

export async function insertPaymentEventRepository(data: {
  paymentId: number
  type: string
  message?: string | null
  responseCode?: string | null
  metadata?: string | null
}): Promise<PaymentEventRecord | null> {
  const rows = await db.insert(paymentEvents).values(data).returning()
  return rows[0] ?? null
}

export async function setPaymentScenarioRepository(
  reference: string,
  scenario: string
) {
  const row = await db
    .select({ id: payments.id, metadata: payments.metadata })
    .from(payments)
    .where(eq(payments.authority, reference))
    .limit(1)

  if (!row[0]) return null

  let metadata: Record<string, unknown> = {}

  try {
    metadata = row[0].metadata ? JSON.parse(row[0].metadata) : {}
  } catch {
    metadata = {}
  }

  metadata.scenario = scenario

  await db
    .update(payments)
    .set({ metadata: JSON.stringify(metadata) })
    .where(eq(payments.id, row[0].id))
    .run()

  return row[0].id
}

/* ==========================================================================
   FINALIZE
   ========================================================================== */

type FinalizeInput = {
  reference: string
  status: "success" | "failed" | "canceled" | "expired"
  transactionId?: string | null
  responseCode?: string | null
  message: string
}

type FinalizeResult = {
  ok: boolean
  status: PaymentStatus | "not_found"
  orderId?: number
  duplicate?: boolean
  message: string
}

function restoreOrderStock(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  orderId: number,
  reason: string
) {
  const items = tx
    .select({
      productId: orderItems.productId,
      variantId: orderItems.variantId,
      quantity: orderItems.quantity,
    })
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId))
    .all()

  for (const item of items) {
    if (item.variantId !== null) {
      const variant = tx
        .select({
          stock: productVariants.stock,
          productName: products.name,
        })
        .from(productVariants)
        .innerJoin(products, eq(products.id, productVariants.productId))
        .where(eq(productVariants.id, item.variantId))
        .get()

      if (variant) {
        const before = Number(variant.stock ?? 0)
        const after = before + item.quantity

        applyStockChangeTx(tx, {
          productId: item.productId,
          variantId: item.variantId,
          before,
          after,
          reason,
          sourceType: "cancellation",
          sourceId: orderId,
        })

        tx.insert(inventoryLogs)
          .values({
            productId: item.productId,
            beforeStock: before,
            afterStock: after,
            reason,
            createdAt: new Date(),
          })
          .run()

        onVariantInventoryAdjustedTx(tx, {
          productId: item.productId,
          variantId: item.variantId,
          productName: variant.productName,
          before,
          after,
          mode: "increment",
          suppressReceiveTask: true,
        })

        continue
      }
    }

    const product = tx
      .select({ stock: products.stock, name: products.name })
      .from(products)
      .where(eq(products.id, item.productId))
      .get()

    if (!product) continue

    const before = Number(product.stock)
    const after = before + item.quantity

    applyStockChangeTx(tx, {
      productId: item.productId,
      variantId: null,
      before,
      after,
      reason,
      sourceType: "cancellation",
      sourceId: orderId,
    })

    tx.insert(inventoryLogs)
      .values({
        productId: item.productId,
        beforeStock: before,
        afterStock: after,
        reason,
        createdAt: new Date(),
      })
      .run()

    onInventoryAdjustedTx(tx, {
      productId: item.productId,
      productName: product.name,
      before,
      after,
      mode: "increment",
      suppressReceiveTask: true,
    })
  }
}

/**
 * Applies a verified gateway outcome in one transaction. The caller must have
 * already verified the reference/amount/signature. Duplicate callbacks are
 * safe: an already-finalized payment is returned as a duplicate success.
 */
export function finalizePaymentRepository(
  input: FinalizeInput
): FinalizeResult {
  return db.transaction((tx) => {
    const row = tx
      .select({
        id: payments.id,
        orderId: payments.orderId,
        status: payments.status,
        gateway: payments.gateway,
        amount: payments.amount,
        orderStatus: orders.status,
        stockReserved: orders.stockReserved,
      })
      .from(payments)
      .innerJoin(orders, eq(orders.id, payments.orderId))
      .where(eq(payments.authority, input.reference))
      .get()

    if (!row) {
      return { ok: false, status: "not_found" as const, message: "پرداخت پیدا نشد." }
    }

    if (row.status !== "pending") {
      return {
        ok: true,
        status: (row.status ?? "pending") as PaymentStatus,
        orderId: row.orderId,
        duplicate: true,
        message: "این پرداخت قبلاً پردازش شده است.",
      }
    }

    const now = new Date()

    tx.update(payments)
      .set({
        status: input.status,
        transactionId: input.transactionId ?? null,
        responseCode: input.responseCode ?? null,
        verifiedAt: now,
      })
      .where(eq(payments.id, row.id))
      .run()

    if (input.status === "success") {
      if (row.orderStatus === "pending") {
        tx.update(orders)
          .set({ status: "paid" })
          .where(eq(orders.id, row.orderId))
          .run()

        tx.insert(orderStatusHistory)
          .values({
            orderId: row.orderId,
            fromStatus: "pending",
            toStatus: "paid",
            note: "پرداخت آنلاین با موفقیت تأیید شد.",
            createdAt: now,
          })
          .run()
      }

      onOrderConfirmedTx(tx, {
        orderId: row.orderId,
        actorId: null,
        eventType: "order.paid",
      })

      notifyOrderCustomerTx(tx, {
        orderId: row.orderId,
        type: "order.paid",
        title: "پرداخت سفارش تأیید شد",
        body: `پرداخت سفارش #ORD-${row.orderId} با موفقیت تأیید شد و سفارش برای آماده‌سازی در جریان است.`,
        priority: "high",
        dedupeKey: `customer:order:${row.orderId}:paid`,
      })
    } else if (
      row.orderStatus === "pending" ||
      row.orderStatus === "paid"
    ) {
      tx.update(orders)
        .set({ status: "canceled", stockReserved: false })
        .where(eq(orders.id, row.orderId))
        .run()

      if (row.stockReserved) {
        restoreOrderStock(tx, row.orderId, `PAYMENT_FAILED_${row.orderId}`)
      }

      tx.insert(orderStatusHistory)
        .values({
          orderId: row.orderId,
          fromStatus: row.orderStatus,
          toStatus: "canceled",
          note: input.message,
          createdAt: now,
        })
        .run()

      onOrderCancelledTx(tx, {
        orderId: row.orderId,
        actorId: null,
        customerInitiated: false,
        wasPaid: false,
      })

      notifyOrderCustomerTx(tx, {
        orderId: row.orderId,
        type: "order.cancelled",
        title: "سفارش به دلیل ناموفق بودن پرداخت لغو شد",
        body: `پرداخت سفارش #ORD-${row.orderId} ناموفق بود و سفارش لغو شد. در صورت تمایل می‌توانید سفارش جدیدی ثبت کنید.`,
        priority: "high",
        dedupeKey: `customer:order:${row.orderId}:payment_failed_cancelled`,
      })

      onPaymentFailedTx(tx, {
        orderId: row.orderId,
        paymentId: row.id,
        amount: row.amount,
        message: input.message,
      })
    }

    tx.insert(paymentEvents)
      .values({
        paymentId: row.id,
        type: `VERIFY_${input.status.toUpperCase()}`,
        message: input.message,
        responseCode: input.responseCode ?? null,
        createdAt: now,
      })
      .run()

    return {
      ok: true,
      status: input.status,
      orderId: row.orderId,
      message: input.message,
    }
  })
}

/* ==========================================================================
   COD COLLECTION
   ========================================================================== */

export type CollectCodPaymentResult =
  | { success: true; message: string; duplicate?: boolean }
  | { success: false; message: string }

/**
 * Records an explicit COD cash collection. A COD order becomes collectible
 * once it has been shipped (shipped or delivered), the amount always comes
 * from the stored payment (never the client), and repeated calls are
 * idempotent. Payment status, the event trail, the order audit log and the
 * collection actor are written atomically.
 */
export function collectCodPaymentRepository(
  paymentId: number,
  adminId: number,
  note?: string
): CollectCodPaymentResult {
  return db.transaction((tx) => {
    const row = tx
      .select({
        id: payments.id,
        orderId: payments.orderId,
        gateway: payments.gateway,
        status: payments.status,
        amount: payments.amount,
        collectedAt: payments.collectedAt,
        orderStatus: orders.status,
        orderPaymentMethod: orders.paymentMethod,
        orderTotal: orders.total,
      })
      .from(payments)
      .innerJoin(orders, eq(orders.id, payments.orderId))
      .where(eq(payments.id, paymentId))
      .get()

    if (!row) {
      return { success: false as const, message: "پرداخت پیدا نشد." }
    }

    /*
     * A genuine COD payment requires both the payment provider and the owning
     * order to be COD. Checking only one side would let a stray payment row
     * from another method be collected as cash.
     */
    if (row.gateway !== "cod" || row.orderPaymentMethod !== "cod") {
      return {
        success: false as const,
        message: "این پرداخت مربوط به پرداخت در محل نیست.",
      }
    }

    if (row.collectedAt) {
      return {
        success: true as const,
        duplicate: true,
        message: "دریافت وجه این سفارش قبلاً ثبت شده است.",
      }
    }

    if (
      row.orderStatus !== "shipped" &&
      row.orderStatus !== "delivered"
    ) {
      return {
        success: false as const,
        message:
          "ثبت دریافت وجه تنها پس از ارسال سفارش توسط مدیر مجاز است.",
      }
    }

    if (row.amount !== row.orderTotal || row.amount <= 0) {
      return {
        success: false as const,
        message: "مبلغ پرداخت با مبلغ سفارش مطابقت ندارد.",
      }
    }

    const now = new Date()

    const updated = tx
      .update(payments)
      .set({
        status: "success",
        collectedAt: now,
        collectedBy: adminId,
      })
      .where(
        and(
          eq(payments.id, paymentId),
          eq(payments.status, "pending"),
          sql`${payments.collectedAt} IS NULL`
        )
      )
      .run()

    if (updated.changes !== 1) {
      return {
        success: true as const,
        duplicate: true,
        message: "دریافت وجه این سفارش قبلاً ثبت شده است.",
      }
    }

    tx.insert(paymentEvents)
      .values({
        paymentId,
        type: "COD_COLLECTED",
        message: "وجه سفارش در محل دریافت و ثبت شد.",
        metadata: JSON.stringify({
          orderId: row.orderId,
          amount: row.amount,
          collectedBy: adminId,
        }),
        createdAt: now,
      })
      .run()

    tx.insert(adminLogs)
      .values({
        adminId,
        action: "COD_PAYMENT_COLLECTED",
        entity: "payment",
        entityId: paymentId,
        description: `دریافت وجه سفارش #${row.orderId} به مبلغ ${row.amount} ثبت شد.`,
        metadata: JSON.stringify({
          orderId: row.orderId,
          before: { status: row.status, collectedAt: null },
          after: {
            status: "success",
            collectedAt: now.toISOString(),
            collectedBy: adminId,
          },
          amount: row.amount,
          note: note ?? null,
        }),
        createdAt: now,
      })
      .run()

    onCodCollectedTx(tx, {
      orderId: row.orderId,
      paymentId,
      amount: row.amount,
    })

    return {
      success: true as const,
      message: "دریافت وجه با موفقیت ثبت شد.",
    }
  })
}

/* ==========================================================================
   ADMIN
   ========================================================================== */
function buildAdminConditions(query: AdminPaymentQuery): SQL[] {
  const conditions: SQL[] = []

  if (query.search?.trim()) {
    const term = `%${query.search.trim()}%`

    conditions.push(
      or(
        like(users.name, term),
        like(users.email, term),
        like(payments.authority, term),
        like(payments.transactionId, term),
        like(sql`CAST(${orders.id} AS TEXT)`, term)
      ) as SQL
    )
  }

  if (query.status && query.status !== "all") {
    conditions.push(eq(payments.status, query.status))
  }

  if (query.provider) {
    conditions.push(eq(payments.gateway, query.provider))
  }

  return conditions
}

export async function getAdminPaymentsRepository(query: AdminPaymentQuery) {
  const page = Math.max(query.page ?? 1, 1)
  const pageSize = Math.min(Math.max(query.pageSize ?? 15, 1), 50)
  const conditions = buildAdminConditions(query)
  const where = conditions.length > 0 ? and(...conditions) : undefined

  const rows = await db
    .select({
      id: payments.id,
      orderId: payments.orderId,
      amount: payments.amount,
      gateway: payments.gateway,
      status: payments.status,
      authority: payments.authority,
      transactionId: payments.transactionId,
      createdAt: payments.createdAt,
      customerName: users.name,
      customerEmail: users.email,
    })
    .from(payments)
    .innerJoin(orders, eq(orders.id, payments.orderId))
    .innerJoin(users, eq(users.id, orders.userId))
    .where(where)
    .orderBy(desc(payments.createdAt), desc(payments.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const countRows = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(payments)
    .innerJoin(orders, eq(orders.id, payments.orderId))
    .innerJoin(users, eq(users.id, orders.userId))
    .where(where)

  const providerRows = await db
    .selectDistinct({ gateway: payments.gateway })
    .from(payments)
    .orderBy(asc(payments.gateway))

  return {
    rows,
    total: Number(countRows[0]?.total ?? 0),
    page,
    pageSize,
    providers: providerRows.map((item) => item.gateway),
  }
}

export async function getAdminPaymentDetailRepository(id: number) {
  const rows = await db
    .select({
      id: payments.id,
      orderId: payments.orderId,
      amount: payments.amount,
      gateway: payments.gateway,
      status: payments.status,
      authority: payments.authority,
      transactionId: payments.transactionId,
      responseCode: payments.responseCode,
      metadata: payments.metadata,
      expiresAt: payments.expiresAt,
      verifiedAt: payments.verifiedAt,
      refundedAt: payments.refundedAt,
      collectedAt: payments.collectedAt,
      collectedByName: sql<string | null>`(
        SELECT u.name FROM users u
        WHERE u.id = ${payments.collectedBy}
        LIMIT 1
      )`,
      createdAt: payments.createdAt,
      customerName: users.name,
      customerEmail: users.email,
      customerId: users.id,
      orderStatus: orders.status,
      orderTotal: orders.total,
    })
    .from(payments)
    .innerJoin(orders, eq(orders.id, payments.orderId))
    .innerJoin(users, eq(users.id, orders.userId))
    .where(eq(payments.id, id))
    .limit(1)

  if (!rows[0]) return null

  const events = await db
    .select({
      id: paymentEvents.id,
      type: paymentEvents.type,
      message: paymentEvents.message,
      responseCode: paymentEvents.responseCode,
      metadata: paymentEvents.metadata,
      createdAt: paymentEvents.createdAt,
    })
    .from(paymentEvents)
    .where(eq(paymentEvents.paymentId, id))
    .orderBy(desc(paymentEvents.createdAt), desc(paymentEvents.id))
    .limit(50)

  return {
    row: rows[0],
    events,
  }
}

export function refundPaymentRepository(
  paymentId: number,
  adminId: number,
  responseCode: string,
  message: string
) {
  return db.transaction((tx) => {
    const row = tx
      .select({
        id: payments.id,
        orderId: payments.orderId,
        status: payments.status,
        gateway: payments.gateway,
        transactionId: payments.transactionId,
        amount: payments.amount,
        orderStatus: orders.status,
        stockReserved: orders.stockReserved,
      })
      .from(payments)
      .innerJoin(orders, eq(orders.id, payments.orderId))
      .where(eq(payments.id, paymentId))
      .get()

    if (!row) {
      return { success: false as const, message: "پرداخت پیدا نشد." }
    }

    if (row.status !== "success") {
      return {
        success: false as const,
        message: "تنها پرداخت موفق قابل بازگشت است.",
      }
    }

    if (
      row.orderStatus === "shipped" ||
      row.orderStatus === "delivered"
    ) {
      return {
        success: false as const,
        message:
          "پرداخت سفارش‌های ارسال‌شده یا تحویل‌شده از این مسیر قابل بازگشت نیست.",
      }
    }

    const now = new Date()

    tx.update(payments)
      .set({ status: "refunded", refundedAt: now, responseCode })
      .where(eq(payments.id, paymentId))
      .run()

    tx.insert(paymentEvents)
      .values({
        paymentId,
        type: "REFUND_SUCCESS",
        message,
        responseCode,
        createdAt: now,
      })
      .run()

    if (row.orderStatus !== "canceled") {
      tx.update(orders)
        .set({ status: "canceled", stockReserved: false })
        .where(eq(orders.id, row.orderId))
        .run()

      if (row.stockReserved) {
        restoreOrderStock(tx, row.orderId, `REFUND_ORDER_${row.orderId}`)
      }

      tx.insert(orderStatusHistory)
        .values({
          orderId: row.orderId,
          fromStatus: row.orderStatus,
          toStatus: "canceled",
          changedBy: adminId,
          note: "بازگشت وجه شبیه‌سازی‌شده و لغو سفارش.",
          createdAt: now,
        })
        .run()
    }

    tx.insert(adminLogs)
      .values({
        adminId,
        action: "PAYMENT_REFUNDED",
        entity: "payment",
        entityId: paymentId,
        description: message,
        metadata: JSON.stringify({
          orderId: row.orderId,
          before: { paymentStatus: "success", orderStatus: row.orderStatus },
          after: { paymentStatus: "refunded", orderStatus: "canceled" },
          amount: row.amount,
          responseCode,
        }),
        createdAt: now,
      })
      .run()

    if (row.orderStatus !== "canceled") {
      onOrderCancelledTx(tx, {
        orderId: row.orderId,
        actorId: adminId,
        customerInitiated: false,
        wasPaid: false,
      })
    }

    onRefundTx(tx, {
      orderId: row.orderId,
      paymentId,
      amount: row.amount,
      message,
    })

    return { success: true as const, message }
  })
}
