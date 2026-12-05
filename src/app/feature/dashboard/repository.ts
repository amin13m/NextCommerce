import {
  and,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lte,
  ne,
  sql,
} from "drizzle-orm"

import { db } from "@/db"
import {
  adminLogs,
  orderItems,
  orders,
  payments,
  products,
  users,
} from "@/db/schema"

const REVENUE_STATUSES = [
  "paid",
  "processing",
  "shipped",
  "delivered",
] as const

/* ==========================================================================
   REFERENCE DATE
   ========================================================================== */

/**
 * The reporting window is anchored to the most recent order so historical
 * datasets still produce a meaningful trend instead of an empty chart.
 */
export async function getLatestOrderDateRepository(): Promise<Date | null> {
  const rows = await db
    .select({ value: sql<number | null>`MAX(${orders.createdAt})` })
    .from(orders)

  const raw = rows[0]?.value

  return raw ? new Date(Number(raw) * 1000) : null
}

/* ==========================================================================
   TOTALS
   ========================================================================== */

export async function getOrderTotalsRepository() {
  const rows = await db
    .select({
      totalOrders: sql<number>`COUNT(*)`,
      revenue: sql<number>`COALESCE(SUM(CASE WHEN ${orders.status} IN ('paid','processing','shipped','delivered') THEN ${orders.total} ELSE 0 END), 0)`,
      pending: sql<number>`COALESCE(SUM(CASE WHEN ${orders.status} = 'pending' THEN 1 ELSE 0 END), 0)`,
      completed: sql<number>`COALESCE(SUM(CASE WHEN ${orders.status} = 'delivered' THEN 1 ELSE 0 END), 0)`,
      canceled: sql<number>`COALESCE(SUM(CASE WHEN ${orders.status} = 'canceled' THEN 1 ELSE 0 END), 0)`,
    })
    .from(orders)

  return rows[0]
}

export async function getRevenueBetweenRepository(from: Date, to: Date) {
  const rows = await db
    .select({
      revenue: sql<number>`COALESCE(SUM(${orders.total}), 0)`,
      count: sql<number>`COUNT(*)`,
    })
    .from(orders)
    .where(
      and(
        inArray(orders.status, [...REVENUE_STATUSES]),
        gte(orders.createdAt, from),
        lte(orders.createdAt, to)
      )
    )

  return rows[0] ?? { revenue: 0, count: 0 }
}

/* ==========================================================================
   TRENDS
   ========================================================================== */

export async function getDailyRevenueRepository(from: Date, to: Date) {
  return db
    .select({
      day: sql<string>`strftime('%Y-%m-%d', ${orders.createdAt}, 'unixepoch')`,
      revenue: sql<number>`COALESCE(SUM(${orders.total}), 0)`,
      count: sql<number>`COUNT(*)`,
    })
    .from(orders)
    .where(
      and(
        inArray(orders.status, [...REVENUE_STATUSES]),
        gte(orders.createdAt, from),
        lte(orders.createdAt, to)
      )
    )
    .groupBy(sql`strftime('%Y-%m-%d', ${orders.createdAt}, 'unixepoch')`)
    .orderBy(sql`strftime('%Y-%m-%d', ${orders.createdAt}, 'unixepoch')`)
}

/* ==========================================================================
   STATUS DISTRIBUTION
   ========================================================================== */

export async function getOrderStatusDistributionRepository() {
  return db
    .select({
      status: orders.status,
      count: sql<number>`COUNT(*)`,
      total: sql<number>`COALESCE(SUM(${orders.total}), 0)`,
    })
    .from(orders)
    .groupBy(orders.status)
}

/* ==========================================================================
   RECENT ORDERS
   ========================================================================== */

export async function getRecentOrdersRepository(limit = 5) {
  return db
    .select({
      id: orders.id,
      total: orders.total,
      status: orders.status,
      createdAt: orders.createdAt,
      customerName: users.name,
      paymentStatus: sql<
        string | null
      >`(SELECT p.status FROM payments p WHERE p.order_id = ${orders.id} ORDER BY p.id DESC LIMIT 1)`,
    })
    .from(orders)
    .innerJoin(users, eq(users.id, orders.userId))
    .orderBy(desc(orders.createdAt), desc(orders.id))
    .limit(limit)
}

/* ==========================================================================
   CUSTOMERS
   ========================================================================== */

export async function getCustomerTotalsRepository() {
  const rows = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(users)
    .where(eq(users.role, "user"))

  return Number(rows[0]?.total ?? 0)
}

export async function getNewCustomersBetweenRepository(
  from: Date,
  to: Date
) {
  const rows = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(users)
    .where(
      and(
        eq(users.role, "user"),
        gte(users.createdAt, from),
        lte(users.createdAt, to)
      )
    )

  return Number(rows[0]?.total ?? 0)
}

export async function getRecentCustomersRepository(limit = 5) {
  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      createdAt: users.createdAt,
      isActive: users.isActive,
      orderCount: sql<number>`(
        SELECT COUNT(*) FROM orders o WHERE o.user_id = ${users.id}
      )`,
      totalSpent: sql<number>`(
        SELECT COALESCE(SUM(o.total), 0) FROM orders o
        WHERE o.user_id = ${users.id}
          AND o.status IN ('paid','processing','shipped','delivered')
      )`,
    })
    .from(users)
    .where(eq(users.role, "user"))
    .orderBy(desc(users.createdAt), desc(users.id))
    .limit(limit)
}

/* ==========================================================================
   PRODUCTS
   ========================================================================== */

export async function getProductTotalsRepository(
  lowStockThreshold = 10
) {
  const rows = await db
    .select({
      total: sql<number>`COUNT(*)`,
      lowStock: sql<number>`COALESCE(SUM(CASE WHEN ${products.stock} > 0 AND ${products.stock} <= ${lowStockThreshold} THEN 1 ELSE 0 END), 0)`,
      outOfStock: sql<number>`COALESCE(SUM(CASE WHEN ${products.stock} <= 0 THEN 1 ELSE 0 END), 0)`,
    })
    .from(products)
    .where(and(isNull(products.deletedAt), ne(products.status, "archived")))

  return rows[0] ?? { total: 0, lowStock: 0, outOfStock: 0 }
}

export async function getNewProductsBetweenRepository(
  from: Date,
  to: Date
) {
  const rows = await db
    .select({ total: sql<number>`COUNT(*)` })
    .from(products)
    .where(
      and(
        isNull(products.deletedAt),
        gte(products.createdAt, from),
        lte(products.createdAt, to)
      )
    )

  return Number(rows[0]?.total ?? 0)
}

export async function getLowStockProductsRepository(
  limit = 5,
  lowStockThreshold = 10
) {
  return db
    .select({
      id: products.id,
      name: products.name,
      sku: products.sku,
      stock: products.stock,
    })
    .from(products)
    .where(
      and(
        isNull(products.deletedAt),
        ne(products.status, "archived"),
        lte(products.stock, lowStockThreshold)
      )
    )
    .orderBy(products.stock, products.name)
    .limit(limit)
}

/* ==========================================================================
   BEST SELLING PRODUCTS
   ========================================================================== */

export async function getBestSellingProductsRepository(limit = 5) {
  return db
    .select({
      id: products.id,
      name: products.name,
      brand: products.brand,
      price: products.price,
      quantity: sql<number>`COALESCE(SUM(${orderItems.quantity}), 0)`,
      revenue: sql<number>`COALESCE(SUM(${orderItems.quantity} * ${orderItems.price}), 0)`,
      categoryName: sql<
        string | null
      >`(
        SELECT c.name FROM categories c
        INNER JOIN product_categories pc ON pc.category_id = c.id
        WHERE pc.product_id = ${products.id}
        ORDER BY c.name
        LIMIT 1
      )`,
    })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .innerJoin(products, eq(products.id, orderItems.productId))
    .where(
      and(ne(orders.status, "canceled"), isNull(products.deletedAt))
    )
    .groupBy(products.id, products.name, products.brand, products.price)
    .orderBy(desc(sql`SUM(${orderItems.quantity})`))
    .limit(limit)
}

/* ==========================================================================
   PAYMENTS (recent payment activity)
   ========================================================================== */

export async function getPaymentSummaryRepository() {
  const rows = await db
    .select({
      success: sql<number>`COALESCE(SUM(CASE WHEN ${payments.status} = 'success' THEN 1 ELSE 0 END), 0)`,
      failed: sql<number>`COALESCE(SUM(CASE WHEN ${payments.status} = 'failed' THEN 1 ELSE 0 END), 0)`,
      pending: sql<number>`COALESCE(SUM(CASE WHEN ${payments.status} = 'pending' THEN 1 ELSE 0 END), 0)`,
    })
    .from(payments)

  return rows[0] ?? { success: 0, failed: 0, pending: 0 }
}

/* ==========================================================================
   OPERATIONS (permission-aware dashboard)
   ========================================================================== */

export async function getPaymentIssuesRepository() {
  const rows = await db
    .select({
      failed: sql<number>`COALESCE(SUM(CASE WHEN ${payments.status} = 'failed' THEN 1 ELSE 0 END), 0)`,
      pending: sql<number>`COALESCE(SUM(CASE WHEN ${payments.status} = 'pending' THEN 1 ELSE 0 END), 0)`,
      refunded: sql<number>`COALESCE(SUM(CASE WHEN ${payments.status} = 'refunded' THEN 1 ELSE 0 END), 0)`,
      codAwaiting: sql<number>`COALESCE(SUM(CASE WHEN ${payments.gateway} = 'cod' AND ${payments.status} = 'pending' AND ${orders.status} IN ('shipped','delivered') THEN 1 ELSE 0 END), 0)`,
    })
    .from(payments)
    .innerJoin(orders, eq(orders.id, payments.orderId))

  return (
    rows[0] ?? { failed: 0, pending: 0, refunded: 0, codAwaiting: 0 }
  )
}

export async function getOrderStatusCountsRepository() {
  return db
    .select({
      status: orders.status,
      count: sql<number>`COUNT(*)`,
      total: sql<number>`COALESCE(SUM(${orders.total}), 0)`,
    })
    .from(orders)
    .groupBy(orders.status)
}

export async function getRecentAdminActivityRepository(limit = 6) {
  return db
    .select({
      id: adminLogs.id,
      action: adminLogs.action,
      description: adminLogs.description,
      createdAt: adminLogs.createdAt,
      adminName: users.name,
    })
    .from(adminLogs)
    .leftJoin(users, eq(users.id, adminLogs.adminId))
    .orderBy(desc(adminLogs.createdAt), desc(adminLogs.id))
    .limit(limit)
}

export async function getPendingOrderCountsRepository() {
  const rows = await db
    .select({
      pending: sql<number>`COALESCE(SUM(CASE WHEN ${orders.status} = 'pending' THEN 1 ELSE 0 END), 0)`,
      paid: sql<number>`COALESCE(SUM(CASE WHEN ${orders.status} = 'paid' THEN 1 ELSE 0 END), 0)`,
      processing: sql<number>`COALESCE(SUM(CASE WHEN ${orders.status} = 'processing' THEN 1 ELSE 0 END), 0)`,
      shipped: sql<number>`COALESCE(SUM(CASE WHEN ${orders.status} = 'shipped' THEN 1 ELSE 0 END), 0)`,
    })
    .from(orders)

  return rows[0] ?? { pending: 0, paid: 0, processing: 0, shipped: 0 }
}

/* Keep tree-shaking friendly imports used by the service layer. */
export { REVENUE_STATUSES }
