import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowRight, Pencil } from "lucide-react"

import { Button } from "@/components/ui"
import { EmptyState, PageHeader } from "@/components/admin/ui"

import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import { assertModuleEnabled } from "@/app/feature/module/guard"
import { getAdminCouponDetail } from "@/app/feature/coupon/service"
import CopyCouponCode from "@/app/feature/coupon/components/CopyCouponCode"
import {
  formatJalaliDateTime,
  formatNumber,
  formatPrice,
} from "@/lib/format"

export const dynamic = "force-dynamic"

interface PageProps {
  params: Promise<{ id: string }>
}

function Stat({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="mt-2 text-lg font-bold text-foreground">{value}</p>
    </div>
  )
}

export default async function CouponDetailPage({ params }: PageProps) {
  const user = await requirePermission("discounts.view")
  const canManage = hasPermission(user, "discounts.manage")
  await assertModuleEnabled("discounts")

  const { id } = await params
  const detail = await getAdminCouponDetail(Number(id))

  if (!detail) {
    notFound()
  }

  const { coupon, usages } = detail

  return (
    <div className="space-y-6">
      <PageHeader
        title={coupon.code}
        description={coupon.description ?? "کد تخفیف فروشگاه"}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href="/admin/discounts">
                <ArrowRight size={16} />
                بازگشت
              </Link>
            </Button>
            {canManage && (
              <Button asChild>
                <Link href={`/admin/discounts/${coupon.id}/edit`}>
                  <Pencil size={16} />
                  ویرایش
                </Link>
              </Button>
            )}
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
        <span className="text-xs font-semibold text-muted-foreground">کد تخفیف:</span>
        <code
          className="select-all rounded-lg bg-muted px-3 py-1.5 font-mono text-sm font-bold text-foreground"
          dir="ltr"
        >
          {coupon.code}
        </code>
        <CopyCouponCode code={coupon.code} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="درصد تخفیف" value={`${formatNumber(coupon.percent)}٪`} />
        <Stat
          label="استفاده"
          value={`${formatNumber(coupon.usageCount)}${
            coupon.maxUsage !== null
              ? ` / ${formatNumber(coupon.maxUsage)}`
              : ""
          }`}
        />
        <Stat
          label="تخفیف کل"
          value={`${formatPrice(coupon.totalDiscount)} تومان`}
        />
        <Stat
          label="وضعیت"
          value={
            coupon.isExpired
              ? "منقضی"
              : coupon.isActive
                ? "فعال"
                : "غیرفعال"
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-border bg-card p-5 text-sm shadow-sm sm:grid-cols-2 xl:grid-cols-4">
        <p>
          <span className="text-muted-foreground">حداقل سفارش: </span>
          {coupon.minOrderAmount > 0
            ? `${formatPrice(coupon.minOrderAmount)} تومان`
            : "بدون حداقل"}
        </p>
        <p>
          <span className="text-muted-foreground">سقف هر مشتری: </span>
          {formatNumber(coupon.perUserLimit)}
        </p>
        <p>
          <span className="text-muted-foreground">شروع: </span>
          {formatJalaliDateTime(coupon.startsAt)}
        </p>
        <p>
          <span className="text-muted-foreground">انقضا: </span>
          {formatJalaliDateTime(coupon.expiresAt)}
        </p>
      </div>

      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex items-center justify-between border-b border-border p-5">
          <h2 className="font-bold text-foreground">تاریخچه استفاده</h2>
          <span className="text-xs text-muted-foreground">
            {formatNumber(usages.length)} مورد اخیر
          </span>
        </div>

        {usages.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="هنوز استفاده‌ای ثبت نشده"
              description="پس از استفاده مشتریان از این کد، تاریخچه در همین بخش نمایش داده می‌شود."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-right">
              <thead>
                <tr className="bg-muted/70 text-xs text-muted-foreground">
                  <th className="px-5 py-4 font-semibold">مشتری</th>
                  <th className="px-5 py-4 font-semibold">سفارش</th>
                  <th className="px-5 py-4 font-semibold">تخفیف</th>
                  <th className="px-5 py-4 font-semibold">زمان</th>
                </tr>
              </thead>
              <tbody>
                {usages.map((usage) => (
                  <tr
                    key={usage.id}
                    className="border-t border-border text-xs"
                  >
                    <td className="px-5 py-4">
                      <p className="font-semibold text-foreground">
                        {usage.userName}
                      </p>
                      <p className="mt-1 text-[10px] text-muted-foreground" dir="ltr">
                        {usage.userEmail}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      {usage.orderId ? (
                        <Link
                          href={`/admin/orders/${usage.orderId}`}
                          className="font-bold text-primary hover:text-primary-hover"
                        >
                          #{formatNumber(usage.orderId)}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-5 py-4 font-semibold text-success-strong">
                      {formatPrice(usage.discountAmount)} تومان
                    </td>
                    <td className="px-5 py-4 text-muted-foreground">
                      {formatJalaliDateTime(usage.usedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
