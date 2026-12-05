import { sql } from "drizzle-orm"

import { db } from "@/db"

import type {
  CouponUsageSummary,
  CustomerReportSummary,
  InventorySummary,
  OperationalSummary,
  PaymentSummary,
  ReportExportType,
  ReportRange,
  SalesSummary,
  StaffActivitySummary,
  StatusBreakdown,
  TopProduct,
} from "./types"

function seconds(range: ReportRange) {
  return {
    start: Math.floor(range.from.getTime() / 1000),
    end: Math.floor(range.to.getTime() / 1000),
  }
}

const PAID_STATUSES = "'paid','processing','shipped','delivered'"

export async function getSalesSummaryRepository(
  range: ReportRange
): Promise<SalesSummary> {
  const { start, end } = seconds(range)

  const row = await db.all<{
    order_count: number
    delivered_count: number
    canceled_count: number
    revenue: number
    subtotal: number
    discount_total: number
  }>(sql`
    SELECT
      COUNT(*) AS order_count,
      SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) AS delivered_count,
      SUM(CASE WHEN status = 'canceled' THEN 1 ELSE 0 END) AS canceled_count,
      COALESCE(SUM(CASE WHEN status IN (${sql.raw(PAID_STATUSES)}) THEN total ELSE 0 END), 0) AS revenue,
      COALESCE(SUM(CASE WHEN status IN (${sql.raw(PAID_STATUSES)}) THEN subtotal ELSE 0 END), 0) AS subtotal,
      COALESCE(SUM(CASE WHEN status IN (${sql.raw(PAID_STATUSES)}) THEN discount_total ELSE 0 END), 0) AS discount_total
    FROM orders
    WHERE created_at BETWEEN ${start} AND ${end}
  `)

  const data = row[0]
  const orderCount = Number(data?.order_count ?? 0)
  const revenue = Number(data?.revenue ?? 0)

  return {
    orderCount,
    deliveredCount: Number(data?.delivered_count ?? 0),
    canceledCount: Number(data?.canceled_count ?? 0),
    revenue,
    subtotal: Number(data?.subtotal ?? 0),
    discountTotal: Number(data?.discount_total ?? 0),
    averageOrderValue: orderCount > 0 ? Math.round(revenue / orderCount) : 0,
  }
}

export async function getOrdersByStatusRepository(
  range: ReportRange
): Promise<StatusBreakdown[]> {
  const { start, end } = seconds(range)

  const rows = await db.all<{ status: string; count: number; total: number }>(sql`
    SELECT status, COUNT(*) AS count, COALESCE(SUM(total), 0) AS total
    FROM orders
    WHERE created_at BETWEEN ${start} AND ${end}
    GROUP BY status
    ORDER BY count DESC
  `)

  return rows.map((row) => ({
    status: String(row.status),
    count: Number(row.count),
    total: Number(row.total),
  }))
}

export async function getPaymentSummaryRepository(
  range: ReportRange
): Promise<PaymentSummary> {
  const { start, end } = seconds(range)

  const [statusRows, gatewayRows] = await Promise.all([
    db.all<{ status: string; count: number; amount: number }>(sql`
      SELECT status, COUNT(*) AS count, COALESCE(SUM(amount), 0) AS amount
      FROM payments
      WHERE created_at BETWEEN ${start} AND ${end}
      GROUP BY status
    `),
    db.all<{ gateway: string; count: number; amount: number }>(sql`
      SELECT gateway, COUNT(*) AS count, COALESCE(SUM(amount), 0) AS amount
      FROM payments
      WHERE created_at BETWEEN ${start} AND ${end}
        AND status = 'success'
      GROUP BY gateway
      ORDER BY amount DESC
    `),
  ])

  const byStatus = new Map(
    statusRows.map((row) => [String(row.status), Number(row.count)])
  )

  const collected = await db.all<{ amount: number }>(sql`
    SELECT COALESCE(SUM(amount), 0) AS amount
    FROM payments
    WHERE collected_at BETWEEN ${start} AND ${end}
  `)

  const refunded = await db.all<{ amount: number }>(sql`
    SELECT COALESCE(SUM(amount), 0) AS amount
    FROM payments
    WHERE status = 'refunded'
      AND refunded_at BETWEEN ${start} AND ${end}
  `)

  return {
    successCount: byStatus.get("success") ?? 0,
    failedCount: byStatus.get("failed") ?? 0,
    refundedCount: byStatus.get("refunded") ?? 0,
    pendingCount: byStatus.get("pending") ?? 0,
    collectedAmount: Number(collected[0]?.amount ?? 0),
    refundedAmount: Number(refunded[0]?.amount ?? 0),
    byGateway: gatewayRows.map((row) => ({
      gateway: String(row.gateway),
      count: Number(row.count),
      amount: Number(row.amount),
    })),
  }
}

export async function getTopProductsRepository(
  range: ReportRange,
  limit = 10
): Promise<TopProduct[]> {
  const { start, end } = seconds(range)

  const rows = await db.all<{
    product_id: number
    name: string
    quantity: number
    revenue: number
  }>(sql`
    SELECT oi.product_id,
           p.name,
           SUM(oi.quantity) AS quantity,
           SUM(oi.quantity * oi.price) AS revenue
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    JOIN products p ON p.id = oi.product_id
    WHERE o.created_at BETWEEN ${start} AND ${end}
      AND o.status IN (${sql.raw(PAID_STATUSES)})
    GROUP BY oi.product_id, p.name
    ORDER BY quantity DESC
    LIMIT ${limit}
  `)

  return rows.map((row) => ({
    productId: Number(row.product_id),
    name: String(row.name),
    quantity: Number(row.quantity),
    revenue: Number(row.revenue),
  }))
}

export async function getInventorySummaryRepository(): Promise<InventorySummary> {
  const rows = await db.all<{
    total_products: number
    low_stock: number
    out_of_stock: number
    total_units: number
    stock_value: number
  }>(sql`
    SELECT
      COUNT(*) AS total_products,
      SUM(CASE WHEN stock > 0 AND stock <= 5 THEN 1 ELSE 0 END) AS low_stock,
      SUM(CASE WHEN stock <= 0 THEN 1 ELSE 0 END) AS out_of_stock,
      COALESCE(SUM(stock), 0) AS total_units,
      COALESCE(SUM(stock * price), 0) AS stock_value
    FROM products
    WHERE deleted_at IS NULL
  `)

  const row = rows[0]

  return {
    totalProducts: Number(row?.total_products ?? 0),
    lowStock: Number(row?.low_stock ?? 0),
    outOfStock: Number(row?.out_of_stock ?? 0),
    totalUnits: Number(row?.total_units ?? 0),
    stockValue: Number(row?.stock_value ?? 0),
  }
}

export async function getCustomerReportRepository(
  range: ReportRange
): Promise<CustomerReportSummary> {
  const { start, end } = seconds(range)

  const [newRows, buyerRows] = await Promise.all([
    db.all<{ total: number }>(sql`
      SELECT COUNT(*) AS total FROM users
      WHERE role = 'user' AND created_at BETWEEN ${start} AND ${end}
    `),
    db.all<{ active: number; repeat: number }>(sql`
      SELECT
        COUNT(DISTINCT o.user_id) AS active,
        COUNT(DISTINCT CASE WHEN counts.total > 1 THEN counts.user_id END) AS repeat
      FROM orders o
      JOIN (
        SELECT user_id, COUNT(*) AS total
        FROM orders
        WHERE created_at BETWEEN ${start} AND ${end}
        GROUP BY user_id
      ) counts ON counts.user_id = o.user_id
      WHERE o.created_at BETWEEN ${start} AND ${end}
    `),
  ])

  const walletRows = await db.all<{ total: number }>(sql`
    SELECT COALESCE(SUM(wallet), 0) AS total FROM users WHERE role = 'user'
  `)

  return {
    newCustomers: Number(newRows[0]?.total ?? 0),
    activeBuyers: Number(buyerRows[0]?.active ?? 0),
    repeatBuyers: Number(buyerRows[0]?.repeat ?? 0),
    walletLiability: Number(walletRows[0]?.total ?? 0),
  }
}

export async function getCouponUsageRepository(
  range: ReportRange,
  limit = 20
): Promise<CouponUsageSummary[]> {
  const { start, end } = seconds(range)

  const rows = await db.all<{
    code: string
    uses: number
    discount_total: number
  }>(sql`
    SELECT c.code,
           COUNT(cu.id) AS uses,
           COALESCE(SUM(cu.discount_amount), 0) AS discount_total
    FROM coupon_usages cu
    JOIN coupons c ON c.id = cu.coupon_id
    WHERE cu.used_at BETWEEN ${start} AND ${end}
    GROUP BY c.id, c.code
    ORDER BY uses DESC
    LIMIT ${limit}
  `)

  return rows.map((row) => ({
    code: String(row.code),
    uses: Number(row.uses),
    discountTotal: Number(row.discount_total),
  }))
}

export async function getStaffActivityRepository(
  range: ReportRange,
  limit = 20
): Promise<StaffActivitySummary[]> {
  const { start, end } = seconds(range)

  const rows = await db.all<{
    name: string
    actions: number
    last_action_at: number | null
  }>(sql`
    SELECT COALESCE(u.name, 'سیستم') AS name,
           COUNT(*) AS actions,
           MAX(l.created_at) AS last_action_at
    FROM admin_logs l
    LEFT JOIN users u ON u.id = l.admin_id
    WHERE l.created_at BETWEEN ${start} AND ${end}
    GROUP BY l.admin_id, u.name
    ORDER BY actions DESC
    LIMIT ${limit}
  `)

  return rows.map((row) => ({
    name: String(row.name),
    actions: Number(row.actions),
    lastActionAt: row.last_action_at
      ? new Date(Number(row.last_action_at) * 1000)
      : null,
  }))
}

export async function getOperationalSummaryRepository(): Promise<OperationalSummary> {
  const rows = await db.all<{ status: string; count: number }>(sql`
    SELECT status, COUNT(*) AS count
    FROM fulfillments
    GROUP BY status
    ORDER BY count DESC
  `)

  const fulfillment = rows.map((row) => ({
    status: String(row.status),
    count: Number(row.count),
  }))

  const open = fulfillment
    .filter(
      (row) =>
        row.status !== "delivered" && row.status !== "canceled"
    )
    .reduce((sum, row) => sum + row.count, 0)

  const delivered =
    fulfillment.find((row) => row.status === "delivered")?.count ?? 0

  return {
    fulfillment,
    openFulfillments: open,
    deliveredFulfillments: delivered,
  }
}

/* ==========================================================================
   CSV EXPORTS
   ========================================================================== */

export async function getExportRowsRepository(
  type: ReportExportType,
  range: ReportRange,
  limit = 5000
): Promise<Array<Record<string, string | number | null>>> {
  const { start, end } = seconds(range)

  if (type === "orders") {
    const rows = await db.all<Record<string, string | number | null>>(sql`
      SELECT o.id, o.created_at, o.status, o.payment_method, o.total,
             o.subtotal, o.discount_total, o.coupon_code,
             u.name AS customer_name, u.email AS customer_email
      FROM orders o
      JOIN users u ON u.id = o.user_id
      WHERE o.created_at BETWEEN ${start} AND ${end}
      ORDER BY o.created_at DESC
      LIMIT ${limit}
    `)

    return rows
  }

  if (type === "payments") {
    return db.all<Record<string, string | number | null>>(sql`
      SELECT p.id, p.order_id, p.amount, p.gateway, p.status,
             p.created_at, p.verified_at, p.refunded_at, p.collected_at
      FROM payments p
      WHERE p.created_at BETWEEN ${start} AND ${end}
      ORDER BY p.created_at DESC
      LIMIT ${limit}
    `)
  }

  if (type === "products") {
    return db.all<Record<string, string | number | null>>(sql`
      SELECT p.id, p.name, p.sku, p.price, p.stock, p.status, p.rating,
             p.rating_count, p.created_at
      FROM products p
      WHERE p.deleted_at IS NULL
      ORDER BY p.id
      LIMIT ${limit}
    `)
  }

  if (type === "customers") {
    return db.all<Record<string, string | number | null>>(sql`
      SELECT u.id, u.name, u.email, u.phone, u.wallet, u.is_active,
             u.created_at,
             (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS order_count,
             (SELECT COALESCE(SUM(o.total), 0) FROM orders o WHERE o.user_id = u.id
                AND o.status IN (${sql.raw(PAID_STATUSES)})) AS total_spent
      FROM users u
      WHERE u.role = 'user' AND u.created_at BETWEEN ${start} AND ${end}
      ORDER BY u.created_at DESC
      LIMIT ${limit}
    `)
  }

  if (type === "coupons") {
    return db.all<Record<string, string | number | null>>(sql`
      SELECT c.code, c.percent, c.used_count, c.is_active, c.expires_at,
             COUNT(cu.id) AS uses_in_range,
             COALESCE(SUM(cu.discount_amount), 0) AS discount_in_range
      FROM coupons c
      LEFT JOIN coupon_usages cu
        ON cu.coupon_id = c.id AND cu.used_at BETWEEN ${start} AND ${end}
      GROUP BY c.id
      ORDER BY uses_in_range DESC
      LIMIT ${limit}
    `)
  }

  return db.all<Record<string, string | number | null>>(sql`
    SELECT l.id, l.created_at, COALESCE(u.name, 'سیستم') AS admin_name,
           l.action, l.entity, l.entity_id, l.description
    FROM admin_logs l
    LEFT JOIN users u ON u.id = l.admin_id
    WHERE l.created_at BETWEEN ${start} AND ${end}
    ORDER BY l.created_at DESC
    LIMIT ${limit}
  `)
}
