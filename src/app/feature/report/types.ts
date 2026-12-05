export interface ReportRange {
  from: Date
  to: Date
}

export interface SalesSummary {
  orderCount: number
  deliveredCount: number
  canceledCount: number
  revenue: number
  subtotal: number
  discountTotal: number
  averageOrderValue: number
}

export interface StatusBreakdown {
  status: string
  count: number
  total: number
}

export interface PaymentSummary {
  successCount: number
  failedCount: number
  refundedCount: number
  pendingCount: number
  collectedAmount: number
  refundedAmount: number
  byGateway: Array<{ gateway: string; count: number; amount: number }>
}

export interface TopProduct {
  productId: number
  name: string
  quantity: number
  revenue: number
}

export interface InventorySummary {
  totalProducts: number
  lowStock: number
  outOfStock: number
  totalUnits: number
  stockValue: number
}

export interface CustomerReportSummary {
  newCustomers: number
  activeBuyers: number
  repeatBuyers: number
  walletLiability: number
}

export interface CouponUsageSummary {
  code: string
  uses: number
  discountTotal: number
}

export interface StaffActivitySummary {
  name: string
  actions: number
  lastActionAt: Date | null
}

export interface OperationalSummary {
  fulfillment: Array<{ status: string; count: number }>
  openFulfillments: number
  deliveredFulfillments: number
}

export interface DashboardReport {
  sales: SalesSummary
  ordersByStatus: StatusBreakdown[]
  payments: PaymentSummary
  topProducts: TopProduct[]
  inventory: InventorySummary
  customers: CustomerReportSummary
  coupons: CouponUsageSummary[]
  staff: StaffActivitySummary[]
  operations: OperationalSummary
}

export interface ExportRow {
  [key: string]: string | number | null
}

export type ReportExportType =
  | "orders"
  | "payments"
  | "products"
  | "customers"
  | "coupons"
  | "staff"
