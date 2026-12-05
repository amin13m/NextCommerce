import Link from "next/link"

import { ClipboardList, Search, Truck } from "lucide-react"

import { Button, Input, Select } from "@/components/ui"
import {
  EmptyState,
  PageHeader,
  Pagination,
} from "@/components/admin/ui"
import { requirePermission } from "@/app/feature/auth/auth"
import {
  getFulfillmentList,
  fulfillmentStatusLabel,
} from "@/app/feature/fulfillment/service"
import {
  FULFILLMENT_STATUS_META,
  type FulfillmentStatus,
} from "@/app/feature/fulfillment/types"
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

const quickFilters: Array<{ value: string; label: string }> = [
  { value: "open", label: "در جریان" },
  { value: "pending_review", label: "در انتظار بررسی" },
  { value: "picking", label: "برداشت" },
  { value: "packing", label: "بسته‌بندی" },
  { value: "ready_for_dispatch", label: "آماده ارسال" },
  { value: "out_for_delivery", label: "در مسیر" },
  { value: "failed_delivery", label: "ناموفق" },
  { value: "all", label: "همه" },
]

export default async function AdminFulfillmentPage({
  searchParams,
}: PageProps) {
  await requirePermission("fulfillment.view")

  const params = await searchParams
  const status = first(params.status) ?? "open"
  const search = first(params.search) ?? ""
  const page = Number(first(params.page) ?? "1")

  const result = await getFulfillmentList({
    status: status as FulfillmentStatus | "all" | "open",
    search,
    page: Number.isFinite(page) && page > 0 ? page : 1,
    pageSize: 12,
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title="آماده‌سازی سفارش"
        description="صف عملیاتی برداشت، بسته‌بندی، تخصیص پیک و تحویل. هر تغییر وضعیت در تاریخچه ثبت می‌شود."
        actions={
          <Button asChild variant="outline">
            <Link href="/admin/orders">
              <ClipboardList size={16} />
              سفارش‌ها
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2">
        {quickFilters.map((filter) => {
          const active = status === filter.value

          return (
            <Link
              key={filter.value}
              href={`/admin/fulfillment?status=${filter.value}`}
              className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted"
              }`}
            >
              {filter.label}
            </Link>
          )
        })}
      </div>

      <form
        method="get"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-[1fr_170px_auto_auto]"
      >
        <div className="relative">
          <label htmlFor="search" className="sr-only">
            جستجو
          </label>
          <Search
            size={17}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="search"
            name="search"
            defaultValue={search}
            placeholder="نام مشتری، شماره سفارش یا آماده‌سازی"
            className="pr-10"
          />
        </div>

        <Select name="status" defaultValue={status} aria-label="وضعیت">
          <option value="open">در جریان</option>
          <option value="all">همه</option>
          {Object.entries(FULFILLMENT_STATUS_META).map(([value, meta]) => (
            <option key={value} value={value}>
              {meta.label}
            </option>
          ))}
        </Select>

        <Button type="submit" variant="outline">
          اعمال
        </Button>

        <Button asChild variant="ghost">
          <Link href="/admin/fulfillment">پاک کردن</Link>
        </Button>
      </form>

      {result.items.length === 0 ? (
        <EmptyState
          icon={<Truck size={24} />}
          title="موردی در این صف نیست"
          description="با فیلترهای انتخاب‌شده سفارشی برای آماده‌سازی وجود ندارد."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="divide-y divide-border">
            {result.items.map((item) => {
              const meta = FULFILLMENT_STATUS_META[item.status]

              return (
                <Link
                  key={item.id}
                  href={`/admin/fulfillment/${item.id}`}
                  className="flex flex-col gap-3 p-4 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-foreground">
                        {item.customerName}
                      </span>
                      <span
                        className={`rounded-lg px-2 py-1 text-[10px] font-bold ${meta.badge}`}
                      >
                        {fulfillmentStatusLabel(item.status)}
                      </span>
                    </div>

                    <p className="mt-1 text-xs text-muted-foreground">
                      سفارش #{item.orderId} — {formatNumber(item.itemCount)}{" "}
                      قلم — {item.city ?? "بدون شهر"}
                    </p>

                    <p className="mt-1 text-[11px] text-muted-foreground">
                      انبار: {item.warehouseName ?? "نامشخص"} — کارمند:{" "}
                      {item.assignedUserName ?? "بدون تخصیص"}
                    </p>

                    {item.failureReason && (
                      <p className="mt-1 text-[11px] text-danger-strong">
                        دلیل ناموفق: {item.failureReason}
                      </p>
                    )}
                  </div>

                  <div className="shrink-0 text-left sm:text-right">
                    <p className="text-sm font-bold text-foreground">
                      {formatPrice(item.total)} تومان
                    </p>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {item.updatedAt
                        ? formatJalaliDateTime(item.updatedAt)
                        : "—"}
                    </p>
                  </div>
                </Link>
              )
            })}
          </div>

          <div className="border-t border-border p-4">
            <Pagination
              page={result.page}
              pageCount={result.pageCount}
              basePath="/admin/fulfillment"
              query={{
                status,
                search: search || undefined,
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
