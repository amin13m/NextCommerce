import Link from "next/link"

import {
  ArrowLeft,
  MoreHorizontal,
} from "lucide-react"

import type { DashboardRecentOrder } from "@/app/feature/dashboard/types"
import { formatPrice } from "@/lib/format"

export default function RecentOrders({
  orders,
}: {
  orders: DashboardRecentOrder[]
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="flex items-center justify-between gap-4 border-b border-border p-5 sm:p-6">
        <div>
          <h2 className="font-bold text-foreground">
            آخرین سفارش‌ها
          </h2>

          <p className="mt-1 text-xs text-muted-foreground">
            آخرین تراکنش‌های فروشگاه
          </p>
        </div>

        <Link
          href="/admin/orders"
          className="flex shrink-0 items-center gap-2 rounded-lg text-xs font-bold text-primary transition-colors duration-150 hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-2 focus-visible:ring-offset-card"
        >
          مشاهده همه
          <ArrowLeft size={15} />
        </Link>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[650px] text-right">
          <thead>
            <tr className="bg-muted/70 text-xs text-muted-foreground">
              <th scope="col" className="px-5 py-4 font-semibold">شماره سفارش</th>
              <th scope="col" className="px-5 py-4 font-semibold">مشتری</th>
              <th scope="col" className="px-5 py-4 font-semibold">تاریخ</th>
              <th scope="col" className="px-5 py-4 font-semibold">مبلغ</th>
              <th scope="col" className="px-5 py-4 font-semibold">وضعیت</th>
              <th scope="col" className="px-5 py-4 font-semibold">عملیات</th>
            </tr>
          </thead>

          <tbody>
            {orders.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="px-5 py-10 text-center text-xs text-muted-foreground"
                >
                  هنوز سفارشی ثبت نشده است.
                </td>
              </tr>
            )}

            {orders.map((order) => (
              <tr
                key={order.id}
                className="border-t border-border text-xs transition-colors duration-150 hover:bg-muted/50"
              >
                <td className="px-5 py-5 font-semibold text-primary">
                  <Link
                    href={`/admin/orders/${order.id}`}
                    className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
                  >
                    {order.code}
                  </Link>
                </td>

                <td className="px-5 py-5 font-semibold text-foreground">
                  {order.customer}
                </td>

                <td className="px-5 py-5 text-muted-foreground">
                  {order.date}
                </td>

                <td className="px-5 py-5 font-bold text-foreground">
                  {formatPrice(order.amount)}
                  <span className="mr-1 text-[10px] font-normal text-muted-foreground">
                    تومان
                  </span>
                </td>

                <td className="px-5 py-5">
                  <span
                    className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 font-semibold ${order.statusBadge}`}
                  >
                    {order.statusLabel}
                  </span>
                </td>

                <td className="px-5 py-5">
                  <Link
                    href={`/admin/orders/${order.id}`}
                    aria-label={`مشاهده سفارش ${order.code}`}
                    className="inline-flex rounded-lg p-2 text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
                  >
                    <MoreHorizontal size={18} />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
