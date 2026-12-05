import type { OrderStatus } from "../order/types"

/* ==========================================================================
   DASHBOARD VIEW MODELS
   ========================================================================== */

export type DashboardStatKey =
  | "revenue"
  | "orders"
  | "customers"
  | "products"

export interface DashboardStat {
  key: DashboardStatKey
  title: string
  value: string
  unit: string
  change: string
  positive: boolean
}

export interface DashboardTrendPoint {
  label: string
  value: number
}

export interface DashboardStatus {
  key: OrderStatus
  label: string
  count: number
  percent: number
}

export interface DashboardRecentOrder {
  id: number
  code: string
  customer: string
  date: string
  amount: number
  status: OrderStatus
  statusLabel: string
  statusBadge: string
}

export interface DashboardTopProduct {
  id: number
  name: string
  category: string
  brand: string | null
  sales: number
  price: number
}

export interface DashboardLowStock {
  id: number
  name: string
  sku: string
  stock: number
}

export interface DashboardCustomer {
  id: number
  name: string
  email: string
  orderCount: number
  totalSpent: number
  joinedAt: string
}

export interface DashboardNotification {
  id: string
  title: string
  body: string
  href: string
}

export interface DashboardData {
  stats: DashboardStat[]
  revenue: {
    total: number
    change: string
    positive: boolean
    weekly: DashboardTrendPoint[]
    monthly: DashboardTrendPoint[]
  }
  statuses: DashboardStatus[]
  totalOrders: number
  recentOrders: DashboardRecentOrder[]
  topProducts: DashboardTopProduct[]
  lowStock: DashboardLowStock[]
  recentCustomers: DashboardCustomer[]
  notifications: DashboardNotification[]
  pendingOrders: number
  lowStockCount: number
  outOfStockCount: number
}

/* ==========================================================================
   ROLE / PERMISSION-AWARE OPERATIONS DASHBOARD
   ========================================================================== */

export type DashboardMetricTone =
  | "primary"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "muted"

export interface DashboardMetric {
  key: string
  title: string
  value: string
  unit: string
  href: string
  tone: DashboardMetricTone
}

export interface DashboardTaskItem {
  id: number
  title: string
  type: string
  status: string
  priority: string
  dueDate: Date | null
  isOverdue: boolean
  relatedHref: string | null
}

export interface DashboardTaskGroup {
  key: string
  title: string
  description: string
  href: string
  total: number
  items: DashboardTaskItem[]
}

export interface DashboardQueueItem {
  id: string
  title: string
  meta: string
  href: string
  tone?: DashboardMetricTone
}

export interface DashboardQueue {
  key: string
  title: string
  description: string
  href: string
  emptyLabel: string
  items: DashboardQueueItem[]
}

export interface DashboardActivityItem {
  id: number
  action: string
  description: string | null
  adminName: string | null
  createdAt: Date | null
}

export interface OperationsDashboard {
  metrics: DashboardMetric[]
  taskGroups: DashboardTaskGroup[]
  myTasks: DashboardTaskItem[]
  queues: DashboardQueue[]
  activity: DashboardActivityItem[]
  showSales: boolean
}
