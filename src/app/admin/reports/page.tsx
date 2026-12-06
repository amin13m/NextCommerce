import Link from "next/link"
import {
  BarChart3,
  CreditCard,
  Package,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react"

import { Button, Input } from "@/components/ui"
import { PageHeader } from "@/components/admin/ui"

import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import { assertModuleEnabled } from "@/app/feature/module/guard"
import {
  EXPORT_LABELS,
  formatDateInput,
  getDashboardReport,
  parseReportRange,
} from "@/app/feature/report/service"
import type { ReportExportType } from "@/app/feature/report/types"
import {
  formatJalaliDateTime,
  formatNumber,
  formatPrice,
} from "@/lib/format"

export const dynamic = "force-dynamic"

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

const EXPORT_TYPES = Object.keys(EXPORT_LABELS) as ReportExportType[]

function SummaryCard({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string
  value: string
  hint?: string
  icon: typeof TrendingUp
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon size={16} />
        <span className="text-xs">{label}</span>
      </div>
      <p className="mt-3 text-xl font-bold text-foreground">{value}</p>
      {hint && (
        <p className="mt-1 text-[10px] text-muted-foreground">{hint}</p>
      )}
    </div>
  )
}

export default async function AdminReportsPage({ searchParams }: PageProps) {
  const user = await requirePermission("reports.view")
  const canExport = hasPermission(user, "reports.export")
  await assertModuleEnabled("reports")

  const params = await searchParams
  const range = parseReportRange({
    from: first(params.from),
    to: first(params.to),
  })

  const report = await getDashboardReport(range)
  const from = formatDateInput(range.from)
  const to = formatDateInput(range.to)
  const rangeQuery = `from=${from}&to=${to}`

  return (
    <div className="space-y-6">
      <PageHeader
        title="گزارش‌ها و تحلیل"
        description="فروش، پرداخت، موجودی، مشتریان، کدهای تخفیف و عملکرد کارکنان در بازه انتخابی."
      />

      <form
        method="get"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-2 xl:grid-cols-[1fr_1fr_auto_auto]"
      >
        <div className="space-y-1">
          <label htmlFor="from" className="text-[11px] font-semibold">
            از تاریخ
          </label>
          <Input id="from" name="from" type="date" defaultValue={from} dir="ltr" />
        </div>

        <div className="space-y-1">
          <label htmlFor="to" className="text-[11px] font-semibold">
            تا تاریخ
          </label>
          <Input id="to" name="to" type="date" defaultValue={to} dir="ltr" />
        </div>

        <Button type="submit" variant="outline" className="self-end">
          اعمال بازه
        </Button>

        <Button asChild variant="ghost" className="self-end">
          <Link href="/admin/reports">۳۰ روز اخیر</Link>
        </Button>
      </form>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          icon={TrendingUp}
          label="درآمد (سفارش‌های پرداخت‌شده)"
          value={`${formatPrice(report.sales.revenue)} تومان`}
          hint={`${formatNumber(report.sales.orderCount)} سفارش`}
        />
        <SummaryCard
          icon={BarChart3}
          label="میانگین ارزش سفارش"
          value={`${formatPrice(report.sales.averageOrderValue)} تومان`}
          hint={`تخفیف کل: ${formatPrice(report.sales.discountTotal)} تومان`}
        />
        <SummaryCard
          icon={CreditCard}
          label="پرداخت موفق"
          value={formatNumber(report.payments.successCount)}
          hint={`COD دریافت‌شده: ${formatPrice(report.payments.collectedAmount)} تومان`}
        />
        <SummaryCard
          icon={Wallet}
          label="بازگشت وجه"
          value={`${formatPrice(report.payments.refundedAmount)} تومان`}
          hint={`${formatNumber(report.payments.refundedCount)} تراکنش`}
        />
        <SummaryCard
          icon={Package}
          label="ارزش موجودی"
          value={`${formatPrice(report.inventory.stockValue)} تومان`}
          hint={`${formatNumber(report.inventory.lowStock)} کم‌موجود / ${formatNumber(report.inventory.outOfStock)} ناموجود`}
        />
        <SummaryCard
          icon={Users}
          label="مشتریان جدید"
          value={formatNumber(report.customers.newCustomers)}
          hint={`${formatNumber(report.customers.activeBuyers)} خریدار فعال، ${formatNumber(report.customers.repeatBuyers)} خرید تکراری`}
        />
        <SummaryCard
          icon={Wallet}
          label="بدهی کیف پول"
          value={`${formatPrice(report.customers.walletLiability)} تومان`}
          hint="مجموع موجودی کیف پول مشتریان"
        />
        <SummaryCard
          icon={Package}
          label="آماده‌سازی باز"
          value={formatNumber(report.operations.openFulfillments)}
          hint={`${formatNumber(report.operations.deliveredFulfillments)} تحویل‌شده`}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <h2 className="border-b border-border p-5 font-bold text-foreground">
            سفارش‌ها به تفکیک وضعیت
          </h2>

          {report.ordersByStatus.length === 0 ? (
            <p className="p-5 text-xs text-muted-foreground">داده‌ای نیست.</p>
          ) : (
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="bg-muted/70 text-muted-foreground">
                  <th className="px-5 py-3 font-semibold">وضعیت</th>
                  <th className="px-5 py-3 font-semibold">تعداد</th>
                  <th className="px-5 py-3 font-semibold">مبلغ</th>
                </tr>
              </thead>
              <tbody>
                {report.ordersByStatus.map((row) => (
                  <tr key={row.status} className="border-t border-border">
                    <td className="px-5 py-3 font-semibold text-foreground">
                      {row.status}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">
                      {formatNumber(row.count)}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">
                      {formatPrice(row.total)} تومان
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <h2 className="border-b border-border p-5 font-bold text-foreground">
            پرفروش‌ترین محصولات
          </h2>

          {report.topProducts.length === 0 ? (
            <p className="p-5 text-xs text-muted-foreground">داده‌ای نیست.</p>
          ) : (
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="bg-muted/70 text-muted-foreground">
                  <th className="px-5 py-3 font-semibold">محصول</th>
                  <th className="px-5 py-3 font-semibold">تعداد</th>
                  <th className="px-5 py-3 font-semibold">درآمد</th>
                </tr>
              </thead>
              <tbody>
                {report.topProducts.map((row) => (
                  <tr key={row.productId} className="border-t border-border">
                    <td className="px-5 py-3">
                      <Link
                        href={`/admin/products/${row.productId}/edit`}
                        className="font-semibold text-primary hover:text-primary-hover"
                      >
                        {row.name}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">
                      {formatNumber(row.quantity)}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">
                      {formatPrice(row.revenue)} تومان
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <h2 className="border-b border-border p-5 font-bold text-foreground">
            کدهای تخفیف
          </h2>

          {report.coupons.length === 0 ? (
            <p className="p-5 text-xs text-muted-foreground">داده‌ای نیست.</p>
          ) : (
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="bg-muted/70 text-muted-foreground">
                  <th className="px-5 py-3 font-semibold">کد</th>
                  <th className="px-5 py-3 font-semibold">استفاده</th>
                  <th className="px-5 py-3 font-semibold">تخفیف</th>
                </tr>
              </thead>
              <tbody>
                {report.coupons.map((row) => (
                  <tr key={row.code} className="border-t border-border">
                    <td className="px-5 py-3 font-semibold text-foreground" dir="ltr">
                      {row.code}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">
                      {formatNumber(row.uses)}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">
                      {formatPrice(row.discountTotal)} تومان
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <h2 className="border-b border-border p-5 font-bold text-foreground">
            فعالیت کارکنان
          </h2>

          {report.staff.length === 0 ? (
            <p className="p-5 text-xs text-muted-foreground">داده‌ای نیست.</p>
          ) : (
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="bg-muted/70 text-muted-foreground">
                  <th className="px-5 py-3 font-semibold">کارمند</th>
                  <th className="px-5 py-3 font-semibold">اقدام‌ها</th>
                  <th className="px-5 py-3 font-semibold">آخرین فعالیت</th>
                </tr>
              </thead>
              <tbody>
                {report.staff.map((row) => (
                  <tr key={row.name} className="border-t border-border">
                    <td className="px-5 py-3 font-semibold text-foreground">
                      {row.name}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">
                      {formatNumber(row.actions)}
                    </td>
                    <td className="px-5 py-3 text-muted-foreground">
                      {formatJalaliDateTime(row.lastActionAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
        <h2 className="font-bold text-foreground">خروجی CSV</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          خروجی‌ها با مجوز «خروجی گزارش‌ها» محافظت می‌شوند و حداکثر ۵۰۰۰ ردیف در
          هر درخواست تولید می‌کنند.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {canExport &&
            EXPORT_TYPES.map((type) => (
            <Button key={type} asChild variant="outline" size="sm">
              <a href={`/admin/reports/export?type=${type}&${rangeQuery}`}>
                {EXPORT_LABELS[type]}
              </a>
            </Button>
          ))}
        </div>
      </section>
    </div>
  )
}
