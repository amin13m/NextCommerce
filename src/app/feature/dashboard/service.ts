import { addDays, formatJalali, formatNumber, formatPrice, startOfDay } from "@/lib/format"

import { ORDER_STATUS_META, type OrderStatus } from "../order/types"
import {
  getBestSellingProductsRepository,
  getCustomerTotalsRepository,
  getDailyRevenueRepository,
  getLatestOrderDateRepository,
  getLowStockProductsRepository,
  getNewCustomersBetweenRepository,
  getNewProductsBetweenRepository,
  getOrderTotalsRepository,
  getOrderStatusDistributionRepository,
  getProductTotalsRepository,
  getRecentCustomersRepository,
  getRecentOrdersRepository,
  getRevenueBetweenRepository,
} from "./repository"
import type {
  DashboardCustomer,
  DashboardData,
  DashboardLowStock,
  DashboardRecentOrder,
  DashboardStat,
  DashboardStatus,
  DashboardTopProduct,
  DashboardTrendPoint,
} from "./types"

/* ==========================================================================
   HELPERS
   ========================================================================== */

const DAY_MS = 24 * 60 * 60 * 1000

function percentChange(current: number, previous: number): number {
  if (previous === 0) {
    return current === 0 ? 0 : 100
  }

  return ((current - previous) / previous) * 100
}

function trend(value: number): { change: string; positive: boolean } {
  const rounded = Math.round(Math.abs(value) * 10) / 10

  return {
    change: `${new Intl.NumberFormat("fa-IR", {
      maximumFractionDigits: 1,
    }).format(rounded)}٪`,
    positive: value >= 0,
  }
}

function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function weekdayLabel(date: Date): string {
  return new Intl.DateTimeFormat("fa-IR", {
    weekday: "short",
  }).format(date)
}

function buildDailyTrend(
  rows: Array<{ day: string; revenue: number }>,
  from: Date,
  days: number
): DashboardTrendPoint[] {
  const map = new Map(rows.map((row) => [row.day, Number(row.revenue)]))

  return Array.from({ length: days }, (_, index) => {
    const date = addDays(from, index)

    return {
      label: weekdayLabel(date),
      value: map.get(dayKey(date)) ?? 0,
    }
  })
}

function buildWeeklyBuckets(
  rows: Array<{ day: string; revenue: number }>,
  from: Date
): DashboardTrendPoint[] {
  const map = new Map(rows.map((row) => [row.day, Number(row.revenue)]))

  return Array.from({ length: 4 }, (_, week) => {
    let total = 0

    for (let day = 0; day < 7; day++) {
      total += map.get(dayKey(addDays(from, week * 7 + day))) ?? 0
    }

    return {
      label: `هفته ${new Intl.NumberFormat("fa-IR").format(week + 1)}`,
      value: total,
    }
  })
}

const TOP_PRODUCT_COLORS = [
  "bg-primary-soft",
  "bg-success-soft",
  "bg-warning-soft",
  "bg-info-soft",
]

/* ==========================================================================
   DASHBOARD
   ========================================================================== */

export async function getDashboardData(): Promise<DashboardData> {
  const latestOrderDate = await getLatestOrderDateRepository()
  const anchor = latestOrderDate ?? new Date()

  const windowEnd = new Date(startOfDay(anchor).getTime() + DAY_MS - 1000)
  const currentStart = startOfDay(addDays(anchor, -29))
  const previousEnd = new Date(currentStart.getTime() - 1000)
  const previousStart = startOfDay(addDays(currentStart, -30))
  const trendStart = startOfDay(addDays(anchor, -27))
  const weekStart = startOfDay(addDays(anchor, -6))

  const [
    totals,
    revenueCurrent,
    revenuePrevious,
    dailyRows,
    statusRows,
    recentOrders,
    bestSellers,
    lowStockRows,
    customerTotal,
    customersCurrent,
    customersPrevious,
    productTotals,
    productsCurrent,
    productsPrevious,
    recentCustomers,
  ] = await Promise.all([
    getOrderTotalsRepository(),
    getRevenueBetweenRepository(currentStart, windowEnd),
    getRevenueBetweenRepository(previousStart, previousEnd),
    getDailyRevenueRepository(trendStart, windowEnd),
    getOrderStatusDistributionRepository(),
    getRecentOrdersRepository(5),
    getBestSellingProductsRepository(4),
    getLowStockProductsRepository(8),
    getCustomerTotalsRepository(),
    getNewCustomersBetweenRepository(currentStart, windowEnd),
    getNewCustomersBetweenRepository(previousStart, previousEnd),
    getProductTotalsRepository(),
    getNewProductsBetweenRepository(currentStart, windowEnd),
    getNewProductsBetweenRepository(previousStart, previousEnd),
    getRecentCustomersRepository(4),
  ])

  const totalOrders = Number(totals?.totalOrders ?? 0)
  const revenueTotal = Number(totals?.revenue ?? 0)

  const revenueChange = percentChange(
    Number(revenueCurrent?.revenue ?? 0),
    Number(revenuePrevious?.revenue ?? 0)
  )

  const orderChange = percentChange(
    Number(revenueCurrent?.count ?? 0),
    Number(revenuePrevious?.count ?? 0)
  )

  const customerChange = percentChange(customersCurrent, customersPrevious)
  const productChange = percentChange(productsCurrent, productsPrevious)

  const revenueTrend = trend(revenueChange)
  const orderTrend = trend(orderChange)
  const customerTrend = trend(customerChange)
  const productTrend = trend(productChange)

  const stats: DashboardStat[] = [
    {
      key: "revenue",
      title: "فروش کل",
      value: formatPrice(revenueTotal),
      unit: "تومان",
      ...revenueTrend,
    },
    {
      key: "orders",
      title: "سفارش‌ها",
      value: formatNumber(totalOrders),
      unit: "سفارش",
      ...orderTrend,
    },
    {
      key: "customers",
      title: "مشتریان",
      value: formatNumber(customerTotal),
      unit: "نفر",
      ...customerTrend,
    },
    {
      key: "products",
      title: "محصولات",
      value: formatNumber(Number(productTotals?.total ?? 0)),
      unit: "محصول",
      ...productTrend,
    },
  ]

  const statusCounts = new Map(
    statusRows.map((row) => [
      row.status as OrderStatus,
      { count: Number(row.count), total: Number(row.total) },
    ])
  )

  const statusOrder: OrderStatus[] = [
    "delivered",
    "shipped",
    "processing",
    "paid",
    "pending",
    "canceled",
  ]

  const statuses: DashboardStatus[] = statusOrder.map((status) => {
    const entry = statusCounts.get(status)
    const count = entry?.count ?? 0

    return {
      key: status,
      label: ORDER_STATUS_META[status].label,
      count,
      percent: totalOrders > 0 ? Math.round((count / totalOrders) * 100) : 0,
    }
  })

  const recentOrderItems: DashboardRecentOrder[] = recentOrders.map((order) => {
    const status = (order.status ?? "pending") as OrderStatus
    const meta = ORDER_STATUS_META[status]

    return {
      id: order.id,
      code: `#ORD-${order.id}`,
      customer: order.customerName,
      date: formatJalali(order.createdAt),
      amount: Number(order.total),
      status,
      statusLabel: meta.label,
      statusBadge: meta.badge,
    }
  })

  const topProducts: DashboardTopProduct[] = bestSellers.map((product) => ({
    id: product.id,
    name: product.name,
    category: product.categoryName ?? "بدون دسته‌بندی",
    brand: product.brand,
    sales: Number(product.quantity),
    price: Number(product.price),
  }))

  const lowStock: DashboardLowStock[] = lowStockRows.map((product) => ({
    id: product.id,
    name: product.name,
    sku: product.sku,
    stock: Number(product.stock),
  }))

  const recentCustomerItems: DashboardCustomer[] = recentCustomers.map(
    (customer) => ({
      id: customer.id,
      name: customer.name,
      email: customer.email,
      orderCount: Number(customer.orderCount),
      totalSpent: Number(customer.totalSpent),
      joinedAt: formatJalali(customer.createdAt),
    })
  )

  const lowStockCount = Number(productTotals?.lowStock ?? 0)
  const outOfStockCount = Number(productTotals?.outOfStock ?? 0)
  const pendingOrders = Number(totals?.pending ?? 0)

  const notifications = [
    pendingOrders > 0
      ? {
          id: "pending-orders",
          title: "سفارش در انتظار",
          body: `${formatNumber(pendingOrders)} سفارش در انتظار پردازش است.`,
          href: "/admin/orders?status=pending",
        }
      : null,
    lowStockCount + outOfStockCount > 0
      ? {
          id: "low-stock",
          title: "هشدار موجودی",
          body: `${formatNumber(lowStockCount)} محصول کم‌موجود و ${formatNumber(
            outOfStockCount
          )} محصول ناموجود است.`,
          href: "/admin/inventory",
        }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null)

  return {
    stats,
    revenue: {
      total: revenueTotal,
      ...revenueTrend,
      weekly: buildDailyTrend(dailyRows, weekStart, 7),
      monthly: buildWeeklyBuckets(dailyRows, trendStart),
    },
    statuses,
    totalOrders,
    recentOrders: recentOrderItems,
    topProducts,
    lowStock,
    recentCustomers: recentCustomerItems,
    notifications,
    pendingOrders,
    lowStockCount,
    outOfStockCount,
  }
}

/* ==========================================================================
   SHELL COUNTS
   ========================================================================== */

export async function getAdminShellCounts() {
  const [totals, productTotals] = await Promise.all([
    getOrderTotalsRepository(),
    getProductTotalsRepository(),
  ])

  return {
    pendingOrders: Number(totals?.pending ?? 0),
    lowStockCount: Number(productTotals?.lowStock ?? 0),
    outOfStockCount: Number(productTotals?.outOfStock ?? 0),
  }
}

export { TOP_PRODUCT_COLORS }
