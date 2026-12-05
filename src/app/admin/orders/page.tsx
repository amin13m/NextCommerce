import Link from "next/link"

import {
  ArrowLeft,
  Search,
  ShoppingBag,
} from "lucide-react"

import {
  Button,
  Input,
  Select,
} from "@/components/ui"

import { EmptyState, PageHeader, Pagination } from "@/components/admin/ui"
import { requirePermission } from "@/app/feature/auth/auth"

import { getAdminOrders } from "@/app/feature/order/service"
import { orderListQuerySchema } from "@/app/feature/order/schema"
import {
  ORDER_STATUS_META,
  type OrderListFilter,
} from "@/app/feature/order/types"
import {
  formatJalali,
  formatNumber,
  formatPrice,
} from "@/lib/format"

export const dynamic = "force-dynamic"

const filterOptions: Array<{
  value: OrderListFilter
  label: string
}> = [
  { value: "all", label: "همه سفارش‌ها" },
  { value: "pending", label: "در انتظار پرداخت" },
  { value: "processing", label: "در حال پردازش" },
  { value: "shipped", label: "ارسال شده" },
  { value: "delivered", label: "تحویل شده" },
  { value: "customer_confirmed", label: "تأیید دریافت مشتری" },
  { value: "canceled", label: "لغو شده" },
  { value: "cod_awaiting_payment", label: "COD — در انتظار وجه" },
  { value: "cod_collected", label: "COD — وجه دریافت شده" },
  {
    value: "online_awaiting_verification",
    label: "آنلاین — در انتظار تأیید",
  },
]

const paymentLabels: Record<string, { label: string; className: string }> = {
  success: {
    label: "موفق",
    className: "bg-success-soft text-success-strong",
  },
  pending: {
    label: "در انتظار",
    className: "bg-warning-soft text-warning-strong",
  },
  failed: {
    label: "ناموفق",
    className: "bg-danger-soft text-danger-strong",
  },
  canceled: {
    label: "لغو شده",
    className: "bg-muted text-muted-foreground",
  },
  expired: {
    label: "منقضی",
    className: "bg-warning-soft text-warning-strong",
  },
  refunded: {
    label: "بازگشت وجه",
    className: "bg-info-soft text-info-strong",
  },
}

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export default async function AdminOrdersPage({
  searchParams,
}: PageProps) {
  await requirePermission("orders.view")

  const params = await searchParams

  const parsed = orderListQuerySchema.safeParse({
    search: first(params.search),
    status: first(params.status),
    filter: first(params.filter),
    page: first(params.page),
  })

  const query = parsed.success
    ? parsed.data
    : { status: "all" as const, page: 1 }

  const result = await getAdminOrders(query)

  const search = query.search ?? ""
  const filter: OrderListFilter =
    query.filter ??
    (query.status && query.status !== "all"
      ? (query.status as OrderListFilter)
      : "all")

  return (
    <div className="space-y-6">
      <PageHeader
        title="سفارش‌ها"
        description={`${formatNumber(result.total)} سفارش ثبت شده است.`}
      />

      <form
        method="get"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-[1fr_220px_auto_auto]"
      >
        <div>
          <label htmlFor="search" className="sr-only">
            جستجوی سفارش
          </label>

          <div className="relative">
            <Search
              size={17}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />

            <Input
              id="search"
              name="search"
              defaultValue={search}
              placeholder="نام مشتری، ایمیل یا شماره سفارش"
              className="pr-10"
            />
          </div>
        </div>

        <div>
          <label htmlFor="filter" className="sr-only">
            وضعیت سفارش
          </label>

          <Select id="filter" name="filter" defaultValue={filter}>
            {filterOptions.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </Select>
        </div>

        <Button type="submit" variant="outline">
          اعمال فیلتر
        </Button>

        <Button asChild variant="ghost">
          <Link href="/admin/orders">پاک کردن</Link>
        </Button>
      </form>

      {result.items.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag size={24} />}
          title="سفارشی یافت نشد"
          description="با فیلترهای انتخاب‌شده سفارشی وجود ندارد. فیلترها را تغییر دهید."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-right">
              <thead>
                <tr className="bg-muted/70 text-xs text-muted-foreground">
                  <th className="px-5 py-4 font-semibold">شماره سفارش</th>
                  <th className="px-5 py-4 font-semibold">مشتری</th>
                  <th className="px-5 py-4 font-semibold">اقلام</th>
                  <th className="px-5 py-4 font-semibold">مبلغ</th>
                  <th className="px-5 py-4 font-semibold">پرداخت</th>
                  <th className="px-5 py-4 font-semibold">وضعیت</th>
                  <th className="px-5 py-4 font-semibold">تاریخ</th>
                  <th className="px-5 py-4 font-semibold">عملیات</th>
                </tr>
              </thead>

              <tbody>
                {result.items.map((order) => {
                  const meta = ORDER_STATUS_META[order.status]
                  const payment = order.paymentStatus
                    ? paymentLabels[order.paymentStatus]
                    : null

                  return (
                    <tr
                      key={order.id}
                      className="border-t border-border text-xs transition-colors hover:bg-muted/50"
                    >
                      <td className="px-5 py-4 font-bold text-primary">
                        <Link
                          href={`/admin/orders/${order.id}`}
                          className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
                        >
                          #ORD-{order.id}
                        </Link>
                      </td>

                      <td className="px-5 py-4">
                        <p className="font-semibold text-foreground">
                          {order.customerName}
                        </p>
                        <p className="mt-1 text-[10px] text-muted-foreground">
                          {order.customerEmail}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-muted-foreground">
                        {formatNumber(order.itemCount)} عدد
                      </td>

                      <td className="px-5 py-4 font-bold text-foreground">
                        {formatPrice(order.total)}
                        <span className="mr-1 text-[10px] font-normal text-muted-foreground">
                          تومان
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex flex-col items-start gap-1.5">
                          <span className="rounded-lg bg-muted px-2.5 py-1 font-semibold text-muted-foreground">
                            {order.paymentMethod === "cod"
                              ? "پرداخت در محل"
                              : "پرداخت آنلاین"}
                          </span>

                          {payment ? (
                            <span
                              className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 font-semibold ${payment.className}`}
                            >
                              {payment.label}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}

                          {order.paymentMethod === "cod" &&
                            order.paymentCollectedAt && (
                              <span className="whitespace-nowrap rounded-lg bg-success-soft px-2.5 py-1.5 font-semibold text-success-strong">
                                وجه دریافت شد
                              </span>
                            )}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex flex-col items-start gap-1.5">
                          <span
                            className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 font-semibold ${meta.badge}`}
                          >
                            {meta.label}
                          </span>

                          {order.customerConfirmedAt && (
                            <span className="whitespace-nowrap rounded-lg bg-success-soft px-2.5 py-1.5 text-[10px] font-semibold text-success-strong">
                              تأیید دریافت مشتری
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-4 text-muted-foreground">
                        {formatJalali(order.createdAt)}
                      </td>

                      <td className="px-5 py-4">
                        <Link
                          href={`/admin/orders/${order.id}`}
                          className="inline-flex items-center gap-1 rounded-lg text-xs font-bold text-primary transition-colors hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
                        >
                          جزئیات
                          <ArrowLeft size={14} />
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="border-t border-border p-4">
            <Pagination
              page={result.page}
              pageCount={result.pageCount}
              basePath="/admin/orders"
              query={{
                search: query.search,
                filter: filter === "all" ? undefined : filter,
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
