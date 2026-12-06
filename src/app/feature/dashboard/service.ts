import { addDays, formatJalali, formatNumber, formatPrice, startOfDay } from "@/lib/format"

import { getInventorySettings } from "@/app/feature/settings/service"
import type { SafeUser } from "@/app/feature/auth/types"
import {
  getMyOpenTasks,
  getTaskTypeCounts,
  getTasks,
} from "@/app/feature/tasks/service"
import type { TaskListItem } from "@/app/feature/tasks/types"

import { ORDER_STATUS_META, type OrderStatus } from "../order/types"
import {
  getBestSellingProductsRepository,
  getCustomerTotalsRepository,
  getDailyRevenueRepository,
  getLatestOrderDateRepository,
  getLowStockProductsRepository,
  getNewCustomersBetweenRepository,
  getNewProductsBetweenRepository,
  getOrderStatusCountsRepository,
  getOrderTotalsRepository,
  getOrderStatusDistributionRepository,
  getPaymentIssuesRepository,
  getPendingOrderCountsRepository,
  getProductTotalsRepository,
  getRecentAdminActivityRepository,
  getRecentCustomersRepository,
  getRecentOrdersRepository,
  getRevenueBetweenRepository,
} from "./repository"
import type {
  DashboardActivityItem,
  DashboardCustomer,
  DashboardData,
  DashboardLowStock,
  DashboardMetric,
  DashboardQueue,
  DashboardRecentOrder,
  DashboardStat,
  DashboardStatus,
  DashboardTaskGroup,
  DashboardTaskItem,
  DashboardTopProduct,
  DashboardTrendPoint,
  OperationsDashboard,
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
  const [latestOrderDate, inventorySettings] = await Promise.all([
    getLatestOrderDateRepository(),
    getInventorySettings(),
  ])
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
    getLowStockProductsRepository(
      8,
      inventorySettings.lowStockThreshold
    ),
    getCustomerTotalsRepository(),
    getNewCustomersBetweenRepository(currentStart, windowEnd),
    getNewCustomersBetweenRepository(previousStart, previousEnd),
    getProductTotalsRepository(inventorySettings.lowStockThreshold),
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
  const inventorySettings = await getInventorySettings()

  const [totals, productTotals] = await Promise.all([
    getOrderTotalsRepository(),
    getProductTotalsRepository(inventorySettings.lowStockThreshold),
  ])

  return {
    pendingOrders: Number(totals?.pending ?? 0),
    lowStockCount: Number(productTotals?.lowStock ?? 0),
    outOfStockCount: Number(productTotals?.outOfStock ?? 0),
  }
}

export { TOP_PRODUCT_COLORS }

/* ==========================================================================
   ROLE / PERMISSION-AWARE DASHBOARD
   ========================================================================== */

function taskRelatedHref(type: string | null, id: number | null) {
  if (!type || !id) return null
  if (type === "order") return `/admin/orders/${id}`
  if (type === "product") return `/admin/inventory/${id}`
  if (type === "payment") return `/admin/payments/${id}`
  return null
}

function toTaskItem(task: TaskListItem): DashboardTaskItem {
  return {
    id: task.id,
    title: task.title,
    type: task.type,
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate,
    isOverdue: task.isOverdue,
    relatedHref: taskRelatedHref(task.relatedType, task.relatedId),
  }
}

const TASK_GROUP_DEFS: Array<{
  key: string
  title: string
  description: string
  href: string
  types: string[]
  permissions: string[]
}> = [
  {
    key: "order_review",
    title: "بررسی سفارش‌های جدید",
    description: "سفارش‌هایی که پیش از ورود به انبار نیاز به تأیید دارند.",
    href: "/admin/tasks?status=open&types=order_review",
    types: ["order_review"],
    permissions: ["orders.view", "orders.approve", "orders.process"],
  },
  {
    key: "fulfillment",
    title: "آماده‌سازی و تخصیص پیک",
    description: "جمع‌آوری، بسته‌بندی و تعیین پیک برای سفارش‌های تأییدشده.",
    href: "/admin/tasks?status=open&types=order_fulfillment,courier_assignment,delivery_exception",
    types: ["order_fulfillment", "courier_assignment", "delivery_exception"],
    permissions: [
      "orders.view",
      "orders.process",
      "shipping.view",
      "shipping.assign",
    ],
  },
  {
    key: "courier",
    title: "تحویل و پیگیری ارسال",
    description: "تحویل‌های در جریان و موارد دارای تأخیر.",
    href: "/admin/tasks?status=open&types=courier_delivery",
    types: ["courier_delivery"],
    permissions: ["shipping.view", "shipping.update_status", "shipping.assign"],
  },
  {
    key: "inventory",
    title: "موجودی و رسید انبار",
    description: "کمبود موجودی، رسید کالا و اصلاحات انبار.",
    href: "/admin/tasks?status=open&types=inventory_low_stock,inventory_receive",
    types: ["inventory_low_stock", "inventory_receive"],
    permissions: ["inventory.view", "inventory.adjust", "inventory.receive"],
  },
  {
    key: "finance",
    title: "مالی و پرداخت",
    description: "خطای پرداخت، بازگشت وجه و وصول COD.",
    href: "/admin/tasks?status=open&types=payment_failure,refund_review,cod_collection",
    types: ["payment_failure", "refund_review", "cod_collection"],
    permissions: ["payments.view", "payments.collect", "payments.refund"],
  },
  {
    key: "support",
    title: "پرونده‌های پشتیبانی",
    description: "درخواست‌های مشتری و پیگیری‌های باز.",
    href: "/admin/tasks?status=open&types=support_case,delivery_failure",
    types: ["support_case", "delivery_failure"],
    permissions: ["customers.view", "messages.view", "messages.manage"],
  },
]

function hasAnyPermission(user: SafeUser, keys: string[]): boolean {
  if (user.isSuperAdmin) return true
  return keys.some((key) => user.permissions.includes(key))
}

export async function getOperationsDashboard(
  user: SafeUser
): Promise<OperationsDashboard> {
  const can = (key: string) =>
    user.isSuperAdmin || user.permissions.includes(key)

  const canOrders = can("orders.view")
  const canInventory = can("inventory.view")
  const canPayments = can("payments.view")
  const canCustomers = can("customers.view")
  const canReports = can("reports.view")
  const canAudit = can("audit.view")
  const canTasks = can("tasks.view")

  const showSales = canReports

  const inventorySettings = await getInventorySettings()

  const [taskTypeCounts, myTasks] = canTasks
    ? await Promise.all([
        getTaskTypeCounts(user),
        getMyOpenTasks(user, 6),
      ])
    : [{} as Record<string, number>, [] as TaskListItem[]]

  const openTaskTotal = Object.values(taskTypeCounts).reduce(
    (sum, count) => sum + Number(count ?? 0),
    0
  )

  const [
    orderTotals,
    pendingOrderCounts,
    paymentIssues,
    productTotals,
    lowStockRows,
    recentOrders,
    recentCustomers,
    adminActivity,
    statusRows,
  ] = await Promise.all([
    showSales ? getOrderTotalsRepository() : Promise.resolve(null),
    canOrders ? getPendingOrderCountsRepository() : Promise.resolve(null),
    canPayments ? getPaymentIssuesRepository() : Promise.resolve(null),
    canInventory
      ? getProductTotalsRepository(inventorySettings.lowStockThreshold)
      : Promise.resolve(null),
    canInventory
      ? getLowStockProductsRepository(
          6,
          inventorySettings.lowStockThreshold
        )
      : Promise.resolve([]),
    canOrders ? getRecentOrdersRepository(6) : Promise.resolve([]),
    canCustomers ? getRecentCustomersRepository(4) : Promise.resolve([]),
    canAudit ? getRecentAdminActivityRepository(6) : Promise.resolve([]),
    canOrders ? getOrderStatusCountsRepository() : Promise.resolve([]),
  ])

  /* ------------------------------- metrics ------------------------------- */

  const metrics: DashboardMetric[] = []

  if (showSales && orderTotals) {
    metrics.push({
      key: "revenue",
      title: "فروش کل",
      value: formatPrice(Number(orderTotals.revenue ?? 0)),
      unit: "تومان",
      href: "/admin/reports",
      tone: "primary",
    })
  }

  if (canOrders && pendingOrderCounts) {
    metrics.push(
      {
        key: "pending-orders",
        title: "در انتظار پرداخت",
        value: formatNumber(Number(pendingOrderCounts.pending ?? 0)),
        unit: "سفارش",
        href: "/admin/orders?status=pending",
        tone: "warning",
      },
      {
        key: "paid-orders",
        title: "آماده پردازش",
        value: formatNumber(Number(pendingOrderCounts.paid ?? 0)),
        unit: "سفارش",
        href: "/admin/orders?status=paid",
        tone: "info",
      },
      {
        key: "processing-orders",
        title: "در حال آماده‌سازی",
        value: formatNumber(Number(pendingOrderCounts.processing ?? 0)),
        unit: "سفارش",
        href: "/admin/orders?status=processing",
        tone: "primary",
      }
    )
  }

  if (canInventory && productTotals) {
    metrics.push(
      {
        key: "low-stock",
        title: "کمبود موجودی",
        value: formatNumber(Number(productTotals.lowStock ?? 0)),
        unit: "محصول",
        href: "/admin/inventory",
        tone: "warning",
      },
      {
        key: "out-of-stock",
        title: "ناموجود",
        value: formatNumber(Number(productTotals.outOfStock ?? 0)),
        unit: "محصول",
        href: "/admin/inventory",
        tone: "danger",
      }
    )
  }

  if (canPayments && paymentIssues) {
    metrics.push(
      {
        key: "payment-failed",
        title: "پرداخت ناموفق",
        value: formatNumber(Number(paymentIssues.failed ?? 0)),
        unit: "تراکنش",
        href: "/admin/payments?status=failed",
        tone: "danger",
      },
      {
        key: "cod-awaiting",
        title: "COD وصول‌نشده",
        value: formatNumber(Number(paymentIssues.codAwaiting ?? 0)),
        unit: "سفارش",
        href: "/admin/payments?status=pending",
        tone: "warning",
      }
    )
  }

  if (canTasks) {
    metrics.push({
      key: "open-tasks",
      title: "وظایف باز",
      value: formatNumber(openTaskTotal),
      unit: "وظیفه",
      href: "/admin/tasks?status=open",
      tone: "info",
    })
  }

  /* ----------------------------- task groups ----------------------------- */

  const taskGroups: DashboardTaskGroup[] = []
  const visibleGroupDefs = TASK_GROUP_DEFS.filter((def) =>
    hasAnyPermission(user, def.permissions)
  )

  const groupItems = canTasks
    ? await Promise.all(
        visibleGroupDefs.map((def) =>
          getTasks(user, {
            status: "open",
            types: def.types,
            pageSize: 4,
          })
        )
      )
    : visibleGroupDefs.map(() => ({ items: [] as TaskListItem[] }))

  visibleGroupDefs.forEach((def, index) => {
    const items = (groupItems[index]?.items ?? [])
      .slice(0, 4)
      .map(toTaskItem)

    const total = def.types.reduce(
      (sum, type) => sum + Number(taskTypeCounts[type] ?? 0),
      0
    )

    taskGroups.push({
      key: def.key,
      title: def.title,
      description: def.description,
      href: def.href,
      total: total > 0 ? total : items.length,
      items,
    })
  })

  /* ------------------------------- queues -------------------------------- */

  const queues: DashboardQueue[] = []

  if (canOrders) {
    const items = recentOrders.map((order) => {
      const status = (order.status ?? "pending") as OrderStatus
      return {
        id: `order-${order.id}`,
        title: `#ORD-${order.id} — ${order.customerName}`,
        meta: `${ORDER_STATUS_META[status].label} • ${formatPrice(
          Number(order.total)
        )} تومان`,
        href: `/admin/orders/${order.id}`,
        tone: status === "pending" ? ("warning" as const) : undefined,
      }
    })

    queues.push({
      key: "recent-orders",
      title: "آخرین سفارش‌ها",
      description: "آخرین سفارش‌های ثبت‌شده و وضعیت جاری آن‌ها.",
      href: "/admin/orders",
      emptyLabel: "هنوز سفارشی ثبت نشده است.",
      items,
    })
  }

  if (canInventory) {
    queues.push({
      key: "low-stock",
      title: "محصولات نیازمند توجه",
      description: "کالاهایی که موجودی آن‌ها به آستانه هشدار رسیده است.",
      href: "/admin/inventory",
      emptyLabel: "موجودی همه محصولات در وضعیت مناسب است.",
      items: lowStockRows.map((product) => ({
        id: `product-${product.id}`,
        title: product.name,
        meta:
          Number(product.stock) <= 0
            ? `ناموجود • ${product.sku}`
            : `${formatNumber(Number(product.stock))} عدد • ${product.sku}`,
        href: `/admin/inventory/${product.id}`,
        tone: Number(product.stock) <= 0 ? ("danger" as const) : ("warning" as const),
      })),
    })
  }

  if (canPayments && paymentIssues) {
    queues.push({
      key: "payment-issues",
      title: "مسائل پرداخت",
      description: "تراکنش‌های نیازمند بررسی یا پیگیری مالی.",
      href: "/admin/payments",
      emptyLabel: "مشکل پرداختی ثبت نشده است.",
      items: [
        {
          id: "payment-failed",
          title: "پرداخت‌های ناموفق",
          meta: `${formatNumber(Number(paymentIssues.failed ?? 0))} تراکنش`,
          href: "/admin/payments?status=failed",
          tone: "danger",
        },
        {
          id: "payment-pending",
          title: "پرداخت‌های در انتظار",
          meta: `${formatNumber(Number(paymentIssues.pending ?? 0))} تراکنش`,
          href: "/admin/payments?status=pending",
          tone: "warning",
        },
        {
          id: "payment-cod",
          title: "وصول COD",
          meta: `${formatNumber(Number(paymentIssues.codAwaiting ?? 0))} سفارش`,
          href: "/admin/payments?status=pending",
          tone: "warning",
        },
        {
          id: "payment-refunded",
          title: "بازگشت وجه ثبت‌شده",
          meta: `${formatNumber(Number(paymentIssues.refunded ?? 0))} تراکنش`,
          href: "/admin/payments?status=refunded",
        },
      ],
    })
  }

  if (canOrders && statusRows.length > 0) {
    queues.push({
      key: "order-pipeline",
      title: "قیف سفارش‌ها",
      description: "توزیع سفارش‌ها میان مراحل عملیاتی.",
      href: "/admin/orders",
      emptyLabel: "سفارشی برای نمایش وجود ندارد.",
      items: statusRows
        .filter(
          (row) =>
            row.status !== null &&
            ["pending", "paid", "processing", "shipped"].includes(row.status)
        )
        .map((row) => {
          const status = row.status as OrderStatus
          return {
            id: `pipeline-${status}`,
            title: ORDER_STATUS_META[status].label,
            meta: `${formatNumber(Number(row.count))} سفارش`,
            href: `/admin/orders?status=${status}`,
          }
        }),
    })
  }

  if (canCustomers) {
    queues.push({
      key: "recent-customers",
      title: "مشتریان اخیر",
      description: "آخرین کاربران ثبت‌نام‌شده فروشگاه.",
      href: "/admin/customers",
      emptyLabel: "هنوز مشتری ثبت‌نام نکرده است.",
      items: recentCustomers.map((customer) => ({
        id: `customer-${customer.id}`,
        title: customer.name,
        meta: `${formatNumber(
          Number(customer.orderCount)
        )} سفارش • ${formatPrice(Number(customer.totalSpent))} تومان`,
        href: `/admin/customers/${customer.id}`,
      })),
    })
  }

  const activity: DashboardActivityItem[] = adminActivity.map((row) => ({
    id: row.id,
    action: row.action,
    description: row.description,
    adminName: row.adminName,
    createdAt: row.createdAt,
  }))

  return {
    metrics,
    taskGroups,
    myTasks: myTasks.map(toTaskItem),
    queues,
    activity,
    showSales,
  }
}
