import Link from "next/link"
import { PackageSearch, Search } from "lucide-react"

import { Button, Card, CardContent } from "@/components/ui"
import { formatPrice } from "@/app/feature/product/utils"

import {
  ORDER_STATUSES,
  ORDER_STATUS_META,
  type CustomerOrderListResult,
  type CustomerOrderQuery,
} from "../types"
import { formatOrderDate, formatOrderNumber } from "../utils"
import OrderStatusBadge from "./OrderStatusBadge"

interface CustomerOrderListProps {
  result: CustomerOrderListResult
  query: CustomerOrderQuery
}

function buildHref(
  query: CustomerOrderQuery,
  overrides: Record<string, string | undefined>
) {
  const params = new URLSearchParams()

  if (query.status && query.status !== "all") {
    params.set("status", query.status)
  }

  if (query.search) {
    params.set("search", query.search)
  }

  if (query.page && query.page > 1) {
    params.set("page", String(query.page))
  }

  for (const [key, value] of Object.entries(overrides)) {
    if (!value) {
      params.delete(key)
    } else {
      params.set(key, value)
    }
  }

  const search = params.toString()

  return search ? `/orders?${search}` : "/orders"
}

export default function CustomerOrderList({
  result,
  query,
}: CustomerOrderListProps) {
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          <Button
            asChild
            size="sm"
            variant={!query.status || query.status === "all" ? "primary" : "outline"}
          >
            <Link href={buildHref(query, { status: undefined, page: undefined })}>
              همه
            </Link>
          </Button>

          {ORDER_STATUSES.map((status) => (
            <Button
              key={status}
              asChild
              size="sm"
              variant={query.status === status ? "primary" : "outline"}
            >
              <Link
                href={buildHref(query, {
                  status,
                  page: undefined,
                })}
              >
                {ORDER_STATUS_META[status].label}
              </Link>
            </Button>
          ))}
        </div>

        <form
          action="/orders"
          method="get"
          className="flex w-full max-w-sm items-center gap-2"
        >
          {query.status && query.status !== "all" && (
            <input type="hidden" name="status" value={query.status} />
          )}

          <div className="relative flex-1">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              name="search"
              defaultValue={query.search ?? ""}
              placeholder="جستجوی شماره سفارش"
              className="h-10 w-full rounded-xl border border-border bg-card pr-9 pl-3 text-sm outline-none focus:border-primary"
            />
          </div>

          <Button type="submit" size="sm">
            جستجو
          </Button>
        </form>
      </div>

      {result.items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-4 py-14 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <PackageSearch className="h-7 w-7" />
            </span>

            <div>
              <h2 className="text-lg font-bold">سفارشی پیدا نشد</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {query.search || (query.status && query.status !== "all")
                  ? "فیلترها را تغییر دهید یا عبارت دیگری جستجو کنید."
                  : "هنوز سفارشی ثبت نکرده‌اید."}
              </p>
            </div>

            <Button asChild>
              <Link href="/products">مشاهده محصولات</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {result.items.map((order) => (
            <Card key={order.id}>
              <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold">
                      سفارش {formatOrderNumber(order.id)}
                    </p>
                    <OrderStatusBadge status={order.status} />
                  </div>

                  <p className="text-sm text-muted-foreground">
                    {formatOrderDate(order.createdAt)}
                  </p>

                  <p className="text-sm text-muted-foreground">
                    {order.itemCount.toLocaleString("fa-IR")} کالا
                    {order.paymentStatus === "pending" && " • در انتظار پرداخت"}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                  <p className="font-bold text-primary">
                    {formatPrice(order.total)}{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      تومان
                    </span>
                  </p>

                  <Button asChild size="sm" variant="outline">
                    <Link href={`/orders/${order.id}`}>جزئیات سفارش</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {result.pageCount > 1 && (
        <div className="flex items-center justify-center gap-2">
          {result.page > 1 && (
            <Button asChild variant="outline" size="sm">
              <Link
                href={buildHref(query, {
                  page: String(result.page - 1),
                })}
              >
                صفحه قبل
              </Link>
            </Button>
          )}

          <span className="text-sm text-muted-foreground">
            صفحه {result.page.toLocaleString("fa-IR")} از{" "}
            {result.pageCount.toLocaleString("fa-IR")}
          </span>

          {result.page < result.pageCount && (
            <Button asChild variant="outline" size="sm">
              <Link
                href={buildHref(query, {
                  page: String(result.page + 1),
                })}
              >
                صفحه بعد
              </Link>
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
