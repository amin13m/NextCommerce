import {
  and,
  desc,
  eq,
  inArray,
  isNotNull,
  like,
  or,
  sql,
  type SQL,
} from "drizzle-orm"

import { db } from "@/db"
import {
  addresses,
  adminLogs,
  orderItems,
  orderStatusHistory,
  orders,
  payments,
  products,
  users,
} from "@/db/schema"

import type { OrderListQuery, OrderStatus } from "./types"
import { restoreCancelledStock } from "./stock"
import { onOrderCancelledTx } from "@/app/feature/tasks/events"
import { syncFulfillmentCanceledForOrderTx } from "@/app/feature/fulfillment/repository"
import { notifyOrderCustomerTx } from "@/app/feature/notifications/order-events"

/* ==========================================================================
   LIST
   ========================================================================== */

function latestPaymentColumn(column: "status" | "collected_at") {
  const expression =
    column === "status" ? sql`p.status` : sql`p.collected_at`

  return sql<string | number | null>`(
    SELECT ${expression}
    FROM payments p
    WHERE p.order_id = ${orders.id}
    ORDER BY p.id DESC
    LIMIT 1
  )`
}

function buildListConditions(query: OrderListQuery): SQL[] {
  const conditions: SQL[] = []

  if (query.search?.trim()) {
    const term = `%${query.search.trim()}%`

    conditions.push(
      or(
        like(users.name, term),
        like(users.email, term),
        like(sql`CAST(${orders.id} AS TEXT)`, term)
      ) as SQL
    )
  }

  if (query.filter && query.filter !== "all") {
    switch (query.filter) {
      case "customer_confirmed":
        conditions.push(isNotNull(orders.customerConfirmedAt))
        break
      case "cod_awaiting_payment":
        conditions.push(eq(orders.paymentMethod, "cod"))
        conditions.push(
          sql`(${latestPaymentColumn("status")}) = 'pending'`
        )
        break
      case "cod_collected":
        conditions.push(eq(orders.paymentMethod, "cod"))
        conditions.push(
          sql`${latestPaymentColumn("collected_at")} IS NOT NULL`
        )
        break
      case "online_awaiting_verification":
        conditions.push(eq(orders.paymentMethod, "online"))
        conditions.push(
          sql`(${latestPaymentColumn("status")}) = 'pending'`
        )
        break
      default:
        conditions.push(eq(orders.status, query.filter))
        break
    }
  } else if (query.status && query.status !== "all") {
    conditions.push(eq(orders.status, query.status))
  }

  return conditions
}

/**
 * Operational priority for the admin order list. Orders that still need a
 * human decision (awaiting payment/review) come first, followed by paid and
 * in-progress work. Finished or cancelled orders sink to the bottom.
 *
 * The tier is evaluated by SQLite before LIMIT/OFFSET so the order stays stable
 * across pagination and keeps the newest order inside each tier first.
 */
function orderPriorityColumn() {
  return sql`CASE ${orders.status}
    WHEN 'pending' THEN 0
    WHEN 'paid' THEN 1
    WHEN 'processing' THEN 2
    WHEN 'shipped' THEN 3
    WHEN 'delivered' THEN 4
    WHEN 'canceled' THEN 5
    ELSE 6
  END`
}

export async function getOrdersRepository(query: OrderListQuery) {
  const page = Math.max(query.page ?? 1, 1)
  const pageSize = Math.min(Math.max(query.pageSize ?? 12, 1), 50)

  const conditions = buildListConditions(query)
  const where = conditions.length > 0 ? and(...conditions) : undefined

  const items = await db
    .select({
      id: orders.id,
      total: orders.total,
      status: orders.status,
      paymentMethod: orders.paymentMethod,
      customerConfirmedAt: orders.customerConfirmedAt,
      createdAt: orders.createdAt,
      customerName: users.name,
      customerEmail: users.email,
      itemCount: sql<number>`(
        SELECT COALESCE(SUM(oi.quantity), 0)
        FROM order_items oi
        WHERE oi.order_id = ${orders.id}
      )`,
      paymentStatus: latestPaymentColumn("status"),
      paymentCollectedAt: latestPaymentColumn("collected_at"),
    })
    .from(orders)
    .innerJoin(users, eq(users.id, orders.userId))
    .where(where)
    .orderBy(orderPriorityColumn(), desc(orders.createdAt), desc(orders.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize)

  const countRows = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(orders)
    .innerJoin(users, eq(users.id, orders.userId))
    .where(where)

  return {
    rows: items,
    total: Number(countRows[0]?.total ?? 0),
    page,
    pageSize,
  }
}

/* ==========================================================================
   DETAIL
   ========================================================================== */

export async function getOrderByIdRepository(id: number) {
  const order = await db
    .select({
      id: orders.id,
      userId: orders.userId,
      addressId: orders.addressId,
      total: orders.total,
      status: orders.status,
      paymentMethod: orders.paymentMethod,
      customerConfirmedAt: orders.customerConfirmedAt,
      customerConfirmedBy: orders.customerConfirmedBy,
      createdAt: orders.createdAt,
      customerName: users.name,
      customerEmail: users.email,
      customerPhone: users.phone,
      addressCity: addresses.city,
      addressStreet: addresses.street,
      addressPostalCode: addresses.postalCode,
      shippingCity: orders.shippingCity,
      shippingStreet: orders.shippingStreet,
      shippingPostalCode: orders.shippingPostalCode,
      customerConfirmedByName: sql<string | null>`(
        SELECT u.name FROM users u
        WHERE u.id = ${orders.customerConfirmedBy}
        LIMIT 1
      )`,
    })
    .from(orders)
    .innerJoin(users, eq(users.id, orders.userId))
    .leftJoin(addresses, eq(addresses.id, orders.addressId))
    .where(eq(orders.id, id))
    .limit(1)

  if (order.length === 0) {
    return null
  }

  const [items, orderPayments, statusHistory, auditTrail] =
    await Promise.all([
      db
        .select({
          id: orderItems.id,
          productId: orderItems.productId,
          productName: products.name,
          productSku: products.sku,
          quantity: orderItems.quantity,
          unitPrice: orderItems.price,
        })
        .from(orderItems)
        .innerJoin(products, eq(products.id, orderItems.productId))
        .where(eq(orderItems.orderId, id))
        .orderBy(orderItems.id),

      db
        .select({
          id: payments.id,
          amount: payments.amount,
          gateway: payments.gateway,
          status: payments.status,
          authority: payments.authority,
          collectedAt: payments.collectedAt,
          collectedByName: sql<string | null>`(
            SELECT u.name FROM users u
            WHERE u.id = ${payments.collectedBy}
            LIMIT 1
          )`,
        })
        .from(payments)
        .where(eq(payments.orderId, id))
        .orderBy(desc(payments.id)),

      db
        .select({
          id: orderStatusHistory.id,
          fromStatus: orderStatusHistory.fromStatus,
          toStatus: orderStatusHistory.toStatus,
          eventType: orderStatusHistory.eventType,
          note: orderStatusHistory.note,
          changedByName: users.name,
          createdAt: orderStatusHistory.createdAt,
        })
        .from(orderStatusHistory)
        .leftJoin(users, eq(users.id, orderStatusHistory.changedBy))
        .where(eq(orderStatusHistory.orderId, id))
        .orderBy(
          desc(orderStatusHistory.createdAt),
          desc(orderStatusHistory.id)
        ),

      db
        .select({
          id: adminLogs.id,
          action: adminLogs.action,
          description: adminLogs.description,
          createdAt: adminLogs.createdAt,
          adminName: users.name,
        })
        .from(adminLogs)
        .leftJoin(users, eq(users.id, adminLogs.adminId))
        .where(
          and(eq(adminLogs.entity, "order"), eq(adminLogs.entityId, id))
        )
        .orderBy(desc(adminLogs.createdAt), desc(adminLogs.id))
        .limit(50),
    ])

  return {
    row: order[0],
    items,
    payments: orderPayments,
    statusHistory,
    auditTrail,
    paymentStatus: orderPayments[0]?.status ?? null,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
  }
}

/* ==========================================================================
   ADMIN CANCELLATION
   ========================================================================== */

export async function getOrderForAdminCancellationRepository(id: number) {
  const order = await db
    .select({
      id: orders.id,
      userId: orders.userId,
      status: orders.status,
      total: orders.total,
      stockReserved: orders.stockReserved,
      paymentMethod: orders.paymentMethod,
    })
    .from(orders)
    .where(eq(orders.id, id))
    .limit(1)

  if (!order[0]) {
    return null
  }

  const payment = await db
    .select({
      id: payments.id,
      gateway: payments.gateway,
      status: payments.status,
      authority: payments.authority,
      transactionId: payments.transactionId,
      amount: payments.amount,
    })
    .from(payments)
    .where(eq(payments.orderId, id))
    .orderBy(desc(payments.id))
    .limit(1)

  return {
    order: order[0],
    payment: payment[0] ?? null,
  }
}

/**
 * Administrators may cancel an unshipped order. Stock is restored exactly once
 * and the payment is closed (refunded for verified online payments, canceled
 * for COD and failed attempts). The audit entry and status history are written
 * in the same transaction so a cancellation can never be silent.
 */
export function cancelOrderAsAdminRepository(
  id: number,
  adminId: number,
  options: { paymentRefunded: boolean; note?: string }
): { success: true; message: string } | { success: false; message: string } {
  return db.transaction((tx) => {
    const order = tx
      .select({
        id: orders.id,
        status: orders.status,
        total: orders.total,
        stockReserved: orders.stockReserved,
      })
      .from(orders)
      .where(eq(orders.id, id))
      .get()

    if (!order) {
      return { success: false as const, message: "سفارش موردنظر پیدا نشد." }
    }

    const status = order.status ?? "pending"

    if (status === "canceled") {
      return {
        success: false as const,
        message: "این سفارش قبلاً لغو شده است.",
      }
    }

    if (!["pending", "paid", "processing"].includes(status)) {
      return {
        success: false as const,
        message: "سفارش پس از ارسال قابل لغو نیست.",
      }
    }

    const payment = tx
      .select({
        id: payments.id,
        gateway: payments.gateway,
        status: payments.status,
      })
      .from(payments)
      .where(eq(payments.orderId, id))
      .orderBy(desc(payments.id))
      .get()

    if (
      payment?.status === "success" &&
      payment.gateway !== "cod" &&
      !options.paymentRefunded
    ) {
      return {
        success: false as const,
        message: "بازگشت وجه این پرداخت انجام نشده است.",
      }
    }

    const now = new Date()

    const updated = tx
      .update(orders)
      .set({ status: "canceled", stockReserved: false })
      .where(and(eq(orders.id, id), eq(orders.status, status)))
      .run()

    if (updated.changes !== 1) {
      return {
        success: false as const,
        message: "وضعیت سفارش هم‌زمان تغییر کرده است. صفحه را تازه کنید.",
      }
    }

    if (order.stockReserved) {
      restoreCancelledStock(tx, id, adminId)
    }

    let nextPaymentStatus: string | null = null

    if (payment) {
      nextPaymentStatus =
        payment.status === "success" && payment.gateway !== "cod"
          ? "refunded"
          : "canceled"

      tx.update(payments)
        .set({
          status: nextPaymentStatus as "refunded" | "canceled",
          ...(nextPaymentStatus === "refunded" ? { refundedAt: now } : {}),
        })
        .where(eq(payments.id, payment.id))
        .run()
    }

    tx.insert(orderStatusHistory)
      .values({
        orderId: id,
        fromStatus: status,
        toStatus: "canceled",
        eventType: "status_change",
        changedBy: adminId,
        note: options.note ?? "سفارش توسط مدیر لغو شد.",
        createdAt: now,
      })
      .run()

    tx.insert(adminLogs)
      .values({
        adminId,
        action: "ORDER_CANCELED",
        entity: "order",
        entityId: id,
        description: `سفارش #${id} توسط مدیر لغو شد.`,
        metadata: JSON.stringify({
          before: {
            status,
            paymentStatus: payment?.status ?? null,
          },
          after: {
            status: "canceled",
            paymentStatus: nextPaymentStatus,
          },
          amount: order.total,
          note: options.note ?? null,
        }),
        createdAt: now,
      })
      .run()

    onOrderCancelledTx(tx, {
      orderId: id,
      actorId: adminId,
      customerInitiated: false,
      wasPaid: payment?.status === "success" && !options.paymentRefunded,
    })

    notifyOrderCustomerTx(tx, {
      orderId: id,
      type: "order.cancelled",
      title: "سفارش شما لغو شد",
      body: `سفارش #ORD-${id} توسط فروشگاه لغو شد.`,
      priority: "high",
      dedupeKey: `customer:order:${id}:cancelled`,
    })

    syncFulfillmentCanceledForOrderTx(
      tx,
      id,
      adminId,
      options.note ?? "سفارش توسط مدیر لغو شد."
    )

    return {
      success: true as const,
      message: "سفارش با موفقیت لغو شد.",
    }
  })
}

/* ==========================================================================
   AGGREGATES
   ========================================================================== */

export async function getOrderStatusCountsRepository(
  statuses: readonly OrderStatus[] = [
    "pending",
    "paid",
    "processing",
    "shipped",
    "delivered",
    "canceled",
  ]
) {
  return db
    .select({
      status: orders.status,
      count: sql<number>`COUNT(*)`,
      total: sql<number>`COALESCE(SUM(${orders.total}), 0)`,
    })
    .from(orders)
    .where(inArray(orders.status, statuses as OrderStatus[]))
    .groupBy(orders.status)
}
