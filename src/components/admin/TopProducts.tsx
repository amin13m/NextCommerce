import Link from "next/link"

import {
  MoreHorizontal,
  TrendingUp,
} from "lucide-react"

import type { DashboardTopProduct } from "@/app/feature/dashboard/types"
import { formatNumber, formatPrice } from "@/lib/format"

const colors = [
  "bg-primary-soft",
  "bg-success-soft",
  "bg-warning-soft",
  "bg-info-soft",
]

export default function TopProducts({
  products,
}: {
  products: DashboardTopProduct[]
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-bold text-foreground">
            محصولات پرفروش
          </h2>

          <p className="mt-1 text-xs text-muted-foreground">
            محصولات برتر این ماه
          </p>
        </div>

        <Link
          href="/admin/products"
          aria-label="مشاهده محصولات"
          className="rounded-lg p-2 text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
        >
          <MoreHorizontal size={20} />
        </Link>
      </div>

      <div className="mt-6 space-y-5">
        {products.length === 0 && (
          <p className="py-8 text-center text-xs text-muted-foreground">
            هنوز فروشی ثبت نشده است.
          </p>
        )}

        {products.map((product, index) => (
          <div
            key={product.id}
            className="flex items-center gap-3"
          >
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-xl ${colors[index % colors.length]}`}
            >
              <span className="text-sm font-bold text-foreground/70">
                {(product.brand ?? product.name).charAt(0)}
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-foreground">
                {product.name}
              </p>

              <p className="mt-1 truncate text-[10px] text-muted-foreground">
                {product.category}
              </p>

              <div className="mt-2 flex items-center gap-1 text-[10px] text-success-strong">
                <TrendingUp size={12} />

                {formatNumber(product.sales)} فروش
              </div>
            </div>

            <div className="text-left">
              <p className="whitespace-nowrap text-xs font-bold text-foreground">
                {formatPrice(product.price)}
              </p>

              <p className="mt-1 text-[10px] text-muted-foreground">
                تومان
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-xl border border-primary/10 bg-primary-soft p-4">
        <p className="text-xs font-bold text-primary-strong">
          عملکرد محصولات
        </p>

        <p className="mt-2 text-[11px] leading-6 text-primary-strong/80">
          این محصولات بیشترین سهم را در فروش ماه جاری داشته‌اند.
        </p>
      </div>
    </section>
  )
}
