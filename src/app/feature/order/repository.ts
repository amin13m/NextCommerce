import {
  and,
  desc,
  eq,
  inArray,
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
  orders,
  payments,
  products,
  users,
} from "@/db/schema"

import type { OrderListQuery, OrderStatus } from "./types"

/* ==========================================================================
   LIST
   ========================================================================== */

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

  if (query.status && query.status !== "all") {
    conditions.push(eq(orders.status, query.status))
  }

  return conditions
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
      createdAt: orders.createdAt,
      customerName: users.name,
      customerEmail: users.email,
      itemCount: sql<number>`(
        SELECT COALESCE(SUM(oi.quantity), 0)
        FROM order_items oi
        WHERE oi.order_id = ${orders.id}
      )`,
      paymentStatus: sql<
        string | null
      >`(
        SELECT p.status
        FROM payments p
        WHERE p.order_id = ${orders.id}
        ORDER BY p.id DESC
        LIMIT 1
      )`,
    })
    .from(orders)
    .innerJoin(users, eq(users.id, orders.userId))
    .where(where)
    .orderBy(desc(orders.createdAt), desc(orders.id))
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
      createdAt: orders.createdAt,
      customerName: users.name,
      customerEmail: users.email,
      city: addresses.city,
      street: addresses.street,
      postalCode: addresses.postalCode,
    })
    .from(orders)
    .innerJoin(users, eq(users.id, orders.userId))
    .leftJoin(addresses, eq(addresses.id, orders.addressId))
    .where(eq(orders.id, id))
    .limit(1)

  if (order.length === 0) {
    return null
  }

  const [items, orderPayments, history] = await Promise.all([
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
      })
      .from(payments)
      .where(eq(payments.orderId, id))
      .orderBy(desc(payments.id)),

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
      .limit(30),
  ])

  return {
    row: order[0],
    items,
    payments: orderPayments,
    history,
    paymentStatus: orderPayments[0]?.status ?? null,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
  }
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
