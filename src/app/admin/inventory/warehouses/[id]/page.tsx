import Link from "next/link"
import { notFound } from "next/navigation"

import { ArrowRight, Boxes } from "lucide-react"

import { EmptyState, PageHeader } from "@/components/admin/ui"
import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import {
  getStockOptions,
  getWarehouseStock,
  getWarehouses,
} from "@/app/feature/inventory/operations-service"
import { WarehouseAdjustForm } from "@/app/feature/inventory/components/StockOperationForms"
import { formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

export default async function WarehouseStockPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const user = await requirePermission("warehouses.view")

  const { id } = await params
  const warehouseId = Number(id)

  if (!Number.isInteger(warehouseId) || warehouseId <= 0) notFound()

  const [warehouses, stock, options] = await Promise.all([
    getWarehouses(),
    getWarehouseStock(warehouseId),
    getStockOptions(),
  ])

  const warehouse = warehouses.find((item) => item.id === warehouseId)

  if (!warehouse) notFound()

  const warehouseOptions = options.filter(
    (option) => option.variantId === null || option.stock >= 0
  )

  const canAdjust = hasPermission(user, "inventory.adjust")
  const canReceive = hasPermission(user, "inventory.receive")

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        title={`موجودی ${warehouse.name}`}
        description={`کد ${warehouse.code} — ${formatNumber(
          warehouse.stockUnits
        )} عدد در ${formatNumber(warehouse.productCount)} محصول.`}
        actions={
          <Link
            href="/admin/inventory/warehouses"
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs font-bold text-foreground transition-colors hover:bg-muted"
          >
            <ArrowRight size={15} />
            انبارها
          </Link>
        }
      />

      {stock.length === 0 ? (
        <EmptyState
          icon={<Boxes size={24} />}
          title="موجودی ثبت نشده است"
          description="با ثبت رسید کالا یا انتقال موجودی، این انبار موجودی خواهد داشت."
        />
      ) : (
        <div className="space-y-2 sm:space-y-3">
          <div className="hidden overflow-hidden rounded-2xl border border-border bg-card shadow-sm lg:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-right text-xs">
              <thead>
                <tr className="bg-muted/70 text-muted-foreground">
                  <th className="px-4 py-3 font-semibold">محصول</th>
                  <th className="px-4 py-3 font-semibold">SKU</th>
                  <th className="px-4 py-3 font-semibold">تنوع</th>
                  <th className="px-4 py-3 font-semibold">موجودی</th>
                </tr>
              </thead>
              <tbody>
                {stock.map((row) => (
                  <tr
                    key={`${row.productId}:${row.variantId ?? "base"}`}
                    className="border-t border-border"
                  >
                    <td className="px-4 py-3 font-semibold text-foreground">
                      {row.productName}
                    </td>
                    <td className="px-4 py-3 font-mono text-[10px] text-muted-foreground" dir="ltr">
                      {row.productSku}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {row.variantLabel ?? "پایه"}
                    </td>
                    <td className="px-4 py-3 font-bold text-foreground">
                      {formatNumber(row.stock)} عدد
                    </td>
                  </tr>
                ))}
              </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-2 lg:hidden">
            {stock.map((row) => (
              <article
                key={`${row.productId}:${row.variantId ?? "base"}`}
                className="rounded-2xl border border-border bg-card p-3 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-bold leading-6 text-foreground">
                      {row.productName}
                    </p>
                    <p
                      className="mt-0.5 break-all font-mono text-[10px] text-muted-foreground"
                      dir="ltr"
                    >
                      {row.productSku}
                    </p>
                  </div>

                  <span className="shrink-0 rounded-lg bg-muted px-2 py-1 text-[11px] font-bold text-foreground">
                    {formatNumber(row.stock)} عدد
                  </span>
                </div>

                <p className="mt-2 text-[11px] text-muted-foreground">
                  تنوع: {row.variantLabel ?? "پایه"}
                </p>
              </article>
            ))}
          </div>
        </div>
      )}

      {(canAdjust || canReceive) && (
        <section className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
          <h2 className="font-bold text-foreground">تغییر موجودی این انبار</h2>
          <p className="mt-1 text-xs leading-6 text-muted-foreground">
            هر تغییر به‌صورت تراکنشی در دفتر انبار و سوابق حسابرسی با نام شما
            ثبت می‌شود.
          </p>
          <div className="mt-4">
            <WarehouseAdjustForm
              warehouseId={warehouse.id}
              options={warehouseOptions}
            />
          </div>

          {canReceive && (
            <Link
              href="/admin/inventory/receipts"
              className="mt-3 inline-block text-xs font-bold text-primary hover:text-primary-hover"
            >
              ثبت رسید کالا برای این انبار
            </Link>
          )}
        </section>
      )}
    </div>
  )
}
