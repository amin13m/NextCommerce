import Link from "next/link"
import { notFound } from "next/navigation"

import { ArrowRight, History } from "lucide-react"

import { PageHeader } from "@/components/admin/ui"
import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import InventoryAdjustForm from "@/app/feature/inventory/components/InventoryAdjustForm"

import { getInventoryHistory } from "@/app/feature/inventory/service"
import { getAdminProductDetail } from "@/app/feature/product/service"
import {
  formatJalaliDateTime,
  formatNumber,
} from "@/lib/format"

export const dynamic = "force-dynamic"

const reasonLabels: Record<string, string> = {
  purchase: "خرید / ورود کالا",
  sale: "فروش",
  return: "مرجوعی",
  adjustment: "اصلاح دستی",
  set: "تنظیم مقدار",
  increment: "افزایش",
  decrement: "کاهش",
}

export default async function InventoryHistoryPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const actor = await requirePermission("inventory.view")
  const canAdjust = hasPermission(actor, "inventory.adjust")

  const { id } = await params
  const productId = Number(id)

  if (!Number.isInteger(productId) || productId <= 0) {
    notFound()
  }

  const [product, history] = await Promise.all([
    getAdminProductDetail(productId),
    getInventoryHistory(productId),
  ])

  if (!product) {
    notFound()
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`تاریخچه موجودی — ${product.name}`}
        description={`SKU: ${product.sku}`}
        actions={
          <Link
            href="/admin/inventory"
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-bold text-foreground transition-colors hover:border-border-strong hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
          >
            بازگشت
            <ArrowRight size={15} />
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <p className="text-xs text-muted-foreground">موجودی فعلی</p>

          <p className="mt-2 text-3xl font-bold text-foreground">
            {formatNumber(product.stock)}
            <span className="mr-2 text-xs font-normal text-muted-foreground">
              عدد
            </span>
          </p>

          <div className="mt-5 border-t border-border pt-5">
            <p className="mb-3 text-xs font-bold text-foreground">
              تنظیم سریع
            </p>

            {canAdjust ? (
              <InventoryAdjustForm
                productId={product.id}
                currentStock={product.stock}
              />
            ) : (
              <p className="text-[11px] leading-6 text-muted-foreground">
                برای تنظیم موجودی به دسترسی مربوطه نیاز دارید.
              </p>
            )}
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm xl:col-span-2">
          <div className="flex items-center gap-2 border-b border-border p-5">
            <History size={18} className="text-primary" />
            <h2 className="font-bold text-foreground">
              تاریخچه تغییرات
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-right">
              <thead>
                <tr className="bg-muted/70 text-xs text-muted-foreground">
                  <th className="px-5 py-4 font-semibold">تاریخ</th>
                  <th className="px-5 py-4 font-semibold">قبل</th>
                  <th className="px-5 py-4 font-semibold">بعد</th>
                  <th className="px-5 py-4 font-semibold">تغییر</th>
                  <th className="px-5 py-4 font-semibold">دلیل</th>
                </tr>
              </thead>

              <tbody>
                {history.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-10 text-center text-xs text-muted-foreground"
                    >
                      تغییری برای این محصول ثبت نشده است.
                    </td>
                  </tr>
                )}

                {history.map((log) => {
                  const delta = log.afterStock - log.beforeStock

                  return (
                    <tr
                      key={log.id}
                      className="border-t border-border text-xs"
                    >
                      <td className="px-5 py-4 text-muted-foreground">
                        {formatJalaliDateTime(log.createdAt)}
                      </td>

                      <td className="px-5 py-4 text-foreground">
                        {formatNumber(log.beforeStock)}
                      </td>

                      <td className="px-5 py-4 font-semibold text-foreground">
                        {formatNumber(log.afterStock)}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`rounded-lg px-2 py-1 font-bold ${
                            delta > 0
                              ? "bg-success-soft text-success-strong"
                              : delta < 0
                                ? "bg-danger-soft text-danger-strong"
                                : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {delta > 0 ? "+" : ""}
                          {formatNumber(delta)}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-muted-foreground">
                        {log.reason
                          ? reasonLabels[log.reason] ?? log.reason
                          : "—"}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  )
}
