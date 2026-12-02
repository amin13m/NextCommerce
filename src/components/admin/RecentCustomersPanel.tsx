import Link from "next/link"

import { ArrowLeft } from "lucide-react"

import type { DashboardCustomer } from "@/app/feature/dashboard/types"
import { formatNumber, formatPrice } from "@/lib/format"

export default function RecentCustomersPanel({
  customers,
}: {
  customers: DashboardCustomer[]
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="font-bold text-foreground">
            مشتریان جدید
          </h2>

          <p className="mt-1 text-xs text-muted-foreground">
            آخرین کاربران ثبت‌نام‌شده
          </p>
        </div>

        <Link
          href="/admin/customers"
          className="flex shrink-0 items-center gap-2 rounded-lg text-xs font-bold text-primary transition-colors duration-150 hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
        >
          مشاهده همه
          <ArrowLeft size={15} />
        </Link>
      </div>

      <div className="mt-5 space-y-3">
        {customers.length === 0 && (
          <p className="py-8 text-center text-xs text-muted-foreground">
            هنوز مشتری ثبت‌نام نکرده است.
          </p>
        )}

        {customers.map((customer) => (
          <Link
            key={customer.id}
            href={`/admin/customers/${customer.id}`}
            className="flex items-center gap-3 rounded-xl border border-border p-3 transition-colors hover:border-border-strong hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary-strong">
              {customer.name.charAt(0)}
            </span>

            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-bold text-foreground">
                {customer.name}
              </span>

              <span className="mt-1 block truncate text-[10px] text-muted-foreground">
                {customer.email}
              </span>
            </span>

            <span className="shrink-0 text-left">
              <span className="block text-[10px] font-bold text-foreground">
                {formatNumber(customer.orderCount)} سفارش
              </span>

              <span className="mt-1 block text-[10px] text-muted-foreground">
                {formatPrice(customer.totalSpent)} تومان
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}
