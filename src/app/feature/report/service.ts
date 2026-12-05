import {
  getCouponUsageRepository,
  getCustomerReportRepository,
  getExportRowsRepository,
  getInventorySummaryRepository,
  getOperationalSummaryRepository,
  getOrdersByStatusRepository,
  getPaymentSummaryRepository,
  getSalesSummaryRepository,
  getStaffActivityRepository,
  getTopProductsRepository,
} from "./repository"
import type {
  DashboardReport,
  ReportExportType,
  ReportRange,
} from "./types"

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export function parseReportRange(input: {
  from?: string
  to?: string
}): ReportRange {
  const now = new Date()
  const defaultFrom = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000)

  const from = input.from && DATE_PATTERN.test(input.from)
    ? new Date(`${input.from}T00:00:00`)
    : new Date(
        defaultFrom.getFullYear(),
        defaultFrom.getMonth(),
        defaultFrom.getDate()
      )

  const to = input.to && DATE_PATTERN.test(input.to)
    ? new Date(`${input.to}T23:59:59.999`)
    : new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        23,
        59,
        59,
        999
      )

  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
    return parseReportRange({})
  }

  if (from > to) {
    return { from: to, to: from }
  }

  return { from, to }
}

export function formatDateInput(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export async function getDashboardReport(
  range: ReportRange
): Promise<DashboardReport> {
  const [
    sales,
    ordersByStatus,
    payments,
    topProducts,
    inventory,
    customers,
    coupons,
    staff,
    operations,
  ] = await Promise.all([
    getSalesSummaryRepository(range),
    getOrdersByStatusRepository(range),
    getPaymentSummaryRepository(range),
    getTopProductsRepository(range),
    getInventorySummaryRepository(),
    getCustomerReportRepository(range),
    getCouponUsageRepository(range),
    getStaffActivityRepository(range),
    getOperationalSummaryRepository(),
  ])

  return {
    sales,
    ordersByStatus,
    payments,
    topProducts,
    inventory,
    customers,
    coupons,
    staff,
    operations,
  }
}

const EXPORT_COLUMNS: Record<ReportExportType, Array<[string, string]>> = {
  orders: [
    ["id", "شناسه"],
    ["created_at", "تاریخ ایجاد"],
    ["status", "وضعیت"],
    ["payment_method", "روش پرداخت"],
    ["subtotal", "جمع"],
    ["discount_total", "تخفیف"],
    ["total", "مبلغ نهایی"],
    ["coupon_code", "کد تخفیف"],
    ["customer_name", "مشتری"],
    ["customer_email", "ایمیل"],
  ],
  payments: [
    ["id", "شناسه"],
    ["order_id", "سفارش"],
    ["amount", "مبلغ"],
    ["gateway", "درگاه"],
    ["status", "وضعیت"],
    ["created_at", "تاریخ ایجاد"],
    ["verified_at", "تأیید"],
    ["refunded_at", "بازگشت"],
    ["collected_at", "دریافت COD"],
  ],
  products: [
    ["id", "شناسه"],
    ["name", "نام"],
    ["sku", "SKU"],
    ["price", "قیمت"],
    ["stock", "موجودی"],
    ["status", "وضعیت"],
    ["rating", "امتیاز"],
    ["rating_count", "تعداد امتیاز"],
    ["created_at", "تاریخ ایجاد"],
  ],
  customers: [
    ["id", "شناسه"],
    ["name", "نام"],
    ["email", "ایمیل"],
    ["phone", "تلفن"],
    ["wallet", "کیف پول"],
    ["is_active", "فعال"],
    ["created_at", "عضویت"],
    ["order_count", "تعداد سفارش"],
    ["total_spent", "مجموع خرید"],
  ],
  coupons: [
    ["code", "کد"],
    ["percent", "درصد"],
    ["used_count", "استفاده کل"],
    ["is_active", "فعال"],
    ["expires_at", "انقضا"],
    ["uses_in_range", "استفاده در بازه"],
    ["discount_in_range", "تخفیف در بازه"],
  ],
  staff: [
    ["id", "شناسه"],
    ["created_at", "زمان"],
    ["admin_name", "کارمند"],
    ["action", "اقدام"],
    ["entity", "موجودیت"],
    ["entity_id", "شناسه موجودیت"],
    ["description", "توضیح"],
  ],
}

function escapeCsv(value: string | number | null | undefined): string {
  const text =
    value === null || value === undefined
      ? ""
      : typeof value === "number"
        ? String(value)
        : value

  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }

  return text
}

export async function buildCsvExport(
  type: ReportExportType,
  range: ReportRange
) {
  const rows = await getExportRowsRepository(type, range)
  const columns = EXPORT_COLUMNS[type]
  const header = columns.map(([, label]) => escapeCsv(label)).join(",")

  const body = rows
    .map((row) =>
      columns
        .map(([key]) => {
          const value = row[key]

          if (
            typeof value === "number" &&
            (key.endsWith("_at") && value > 1_000_000_000)
          ) {
            return escapeCsv(
              new Date(value * 1000).toISOString().replace("T", " ").slice(0, 19)
            )
          }

          return escapeCsv(value)
        })
        .join(",")
    )
    .join("\r\n")

  return "\uFEFF" + header + "\r\n" + body
}

export const EXPORT_LABELS: Record<ReportExportType, string> = {
  orders: "سفارش‌ها",
  payments: "پرداخت‌ها",
  products: "محصولات",
  customers: "مشتریان",
  coupons: "کدهای تخفیف",
  staff: "فعالیت کارکنان",
}
