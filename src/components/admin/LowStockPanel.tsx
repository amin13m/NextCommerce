import Link from "next/link"

import { AlertTriangle, ArrowLeft } from "lucide-react"

import type { DashboardLowStock } from "@/app/feature/dashboard/types"
import { formatNumber } from "@/lib/format"

export default function LowStockPanel({
  products,
}: {
  products: DashboardLowStock[]
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="font-bold text-foreground">
            هشدار موجودی
          </h2>

          <p className="mt-1 text-xs text-muted-foreground">
            محصولاتی که نیاز به تأمین دارند
          </p>
        </div>

        <Link
          href="/admin/inventory"
          className="flex shrink-0 items-center gap-2 rounded-lg text-xs font-bold text-primary transition-colors duration-150 hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
        >
          مدیریت
          <ArrowLeft size={15} />
        </Link>
      </div>

      <div className="mt-5 space-y-3">
        {products.length === 0 && (
          <p className="py-8 text-center text-xs text-muted-foreground">
            موجودی همه محصولات در وضعیت مناسب است.
          </p>
        )}

        {products.map((product) => {
          const out = product.stock <= 0

          return (
            <Link
              key={product.id}
              href={`/admin/inventory?search=${encodeURIComponent(product.sku)}`}
              className="flex items-center gap-3 rounded-xl border border-border p-3 transition-colors hover:border-border-strong hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                  out
                    ? "bg-danger-soft text-danger-strong"
                    : "bg-warning-soft text-warning-strong"
                }`}
              >
                <AlertTriangle size={17} />
              </span>

              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-bold text-foreground">
                  {product.name}
                </span>

                <span className="mt-1 block truncate text-[10px] text-muted-foreground">
                  {product.sku}
                </span>
              </span>

              <span
                className={`shrink-0 rounded-lg px-2 py-1 text-[10px] font-bold ${
                  out
                    ? "bg-danger-soft text-danger-strong"
                    : "bg-warning-soft text-warning-strong"
                }`}
              >
                {out ? "ناموجود" : `${formatNumber(product.stock)} عدد`}
              </span>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
