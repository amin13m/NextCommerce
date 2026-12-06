import Link from "next/link"

import { MapPin, PackageSearch, Truck } from "lucide-react"

import { Input, Select } from "@/components/ui"
import { EmptyState, PageHeader, Pagination } from "@/components/admin/ui"
import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import { getCourierShipments } from "@/app/feature/fulfillment/service"
import { FULFILLMENT_STATUS_META } from "@/app/feature/fulfillment/types"
import { CourierQuickAction } from "@/app/feature/fulfillment/components/CourierControls"
import { formatJalaliDateTime, formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export default async function CourierDashboardPage({
  searchParams,
}: PageProps) {
  const user = await requirePermission("courier.view")
  const canUpdate = hasPermission(user, "courier.update")

  const params = await searchParams
  const status = first(params.status) ?? "all"
  const search = first(params.search) ?? ""
  const page = Number(first(params.page) ?? "1")

  const result = await getCourierShipments(user.id, {
    status: status as never,
    search,
    page: Number.isFinite(page) && page > 0 ? page : 1,
    pageSize: 20,
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title="مرسولات من"
        description="فقط مرسولاتی که به شما تخصیص داده شده‌اند نمایش داده می‌شوند. اطلاعات مشتری محدود به موارد لازم تحویل است."
      />

      <form
        method="get"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-[1fr_180px_auto]"
      >
        <Input
          name="search"
          defaultValue={search}
          placeholder="نام مشتری، شماره سفارش یا مرسوله"
          aria-label="جستجو"
        />

        <Select name="status" defaultValue={status} aria-label="وضعیت">
          <option value="all">همه وضعیت‌ها</option>
          <option value="courier_assigned">در انتظار تحویل به پیک</option>
          <option value="picked_up">تحویل گرفته‌شده</option>
          <option value="out_for_delivery">در مسیر تحویل</option>
          <option value="delivered">تحویل شده</option>
          <option value="failed_delivery">ناموفق</option>
        </Select>

        <button
          type="submit"
          className="h-12 rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground transition-colors hover:bg-muted sm:h-11"
        >
          اعمال
        </button>
      </form>

      {result.items.length === 0 ? (
        <EmptyState
          icon={<PackageSearch size={24} />}
          title="مرسوله‌ای برای شما نیست"
          description="در حال حاضر مرسوله‌ای به شما تخصیص داده نشده است."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {result.items.map((item) => {
            const meta = FULFILLMENT_STATUS_META[item.status]

            return (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-border bg-card p-4 shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/admin/courier/${item.id}`}
                      className="font-bold text-foreground hover:text-primary"
                    >
                      {item.customerName}
                    </Link>
                    <span
                      className={`rounded-lg px-2 py-1 text-[10px] font-bold ${meta.badge}`}
                    >
                      {meta.label}
                    </span>
                  </div>

                  <p className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground">
                    <MapPin size={12} />
                    {item.city ?? "شهر نامشخص"} — سفارش #{item.orderId}
                  </p>

                  <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Truck size={12} />
                    {formatNumber(item.itemCount)} قلم
                  </p>

                  {item.failureReason && (
                    <p className="mt-2 rounded-lg bg-danger-soft p-2 text-[10px] text-danger-strong">
                      {item.failureReason}
                    </p>
                  )}

                  <p className="mt-2 text-[10px] text-muted-foreground">
                    {item.updatedAt
                      ? formatJalaliDateTime(item.updatedAt)
                      : "—"}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                  <Link
                    href={`/admin/courier/${item.id}`}
                    className="rounded-xl border border-border bg-card px-3 py-2 text-xs font-bold text-foreground transition-colors hover:bg-muted"
                  >
                    جزئیات
                  </Link>

                  {canUpdate && item.status === "courier_assigned" && (
                    <CourierQuickAction
                      fulfillmentId={item.id}
                      status="picked_up"
                      label="تحویل گرفتم"
                    />
                  )}

                  {canUpdate && item.status === "picked_up" && (
                    <CourierQuickAction
                      fulfillmentId={item.id}
                      status="out_for_delivery"
                      label="شروع مسیر"
                      variant="outline"
                    />
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {result.pageCount > 1 && (
        <Pagination
          page={result.page}
          pageCount={result.pageCount}
          basePath="/admin/courier"
          query={{ status, search: search || undefined }}
        />
      )}
    </div>
  )
}
