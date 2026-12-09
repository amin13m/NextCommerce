import Link from "next/link"

import { Building2, ChevronLeft, Warehouse } from "lucide-react"

import { EmptyState, PageHeader } from "@/components/admin/ui"
import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import { getWarehouses } from "@/app/feature/inventory/operations-service"
import { WarehouseForm } from "@/app/feature/inventory/components/WarehouseForm"
import { formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

export default async function WarehousesPage() {
  const user = await requirePermission("warehouses.view")
  const warehouses = await getWarehouses()
  const canManage = hasPermission(user, "warehouses.manage")

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        title="انبارها"
        description="مدیریت انبارهای فیزیکی، تعیین انبار پیش‌فرض و مشاهده موجودی تخصیص‌یافته هر انبار."
        actions={
          <Link
            href="/admin/inventory"
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs font-bold text-foreground transition-colors hover:bg-muted"
          >
            <ChevronLeft size={15} />
            موجودی
          </Link>
        }
      />

      {warehouses.length === 0 ? (
        <EmptyState
          icon={<Warehouse size={24} />}
          title="انباری ثبت نشده است"
          description="برای شروع عملیات انبار حداقل یک انبار ایجاد کنید."
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
          {warehouses.map((warehouse) => (
            <article
              key={warehouse.id}
              className="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="flex items-start gap-2 font-bold leading-6 text-foreground">
                    <Building2 size={17} className="mt-0.5 shrink-0" />
                    <span className="break-words">{warehouse.name}</span>
                  </h2>
                  <p className="mt-1 break-all font-mono text-[11px] text-muted-foreground" dir="ltr">
                    {warehouse.code}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1">
                  {warehouse.isDefault && (
                    <span className="rounded-lg bg-primary-soft px-2 py-1 text-[10px] font-bold text-primary-strong">
                      پیش‌فرض
                    </span>
                  )}
                  <span
                    className={`rounded-lg px-2 py-1 text-[10px] font-bold ${
                      warehouse.isActive
                        ? "bg-success-soft text-success-strong"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {warehouse.isActive ? "فعال" : "غیرفعال"}
                  </span>
                </div>
              </div>

              <p className="mt-3 text-xs text-muted-foreground">
                {warehouse.city ?? "شهر نامشخص"}
                {warehouse.phone ? ` — ${warehouse.phone}` : ""}
              </p>

              <div className="mt-3 grid grid-cols-2 gap-1.5 text-[11px] sm:gap-2">
                <span className="rounded-lg bg-muted px-2 py-1.5 text-muted-foreground">
                  موجودی: {formatNumber(warehouse.stockUnits)} عدد
                </span>
                <span className="rounded-lg bg-muted px-2 py-1.5 text-muted-foreground">
                  کالاها: {formatNumber(warehouse.productCount)}
                </span>
              </div>

              <Link
                href={`/admin/inventory/warehouses/${warehouse.id}`}
                className="mt-3 inline-block text-xs font-bold text-primary hover:text-primary-hover"
              >
                مشاهده موجودی انبار
              </Link>

              {canManage && (
                <details className="mt-4 border-t border-border pt-4">
                  <summary className="cursor-pointer text-xs font-bold text-foreground">
                    ویرایش انبار
                  </summary>
                  <div className="mt-4">
                    <WarehouseForm warehouse={warehouse} />
                  </div>
                </details>
              )}
            </article>
          ))}
        </div>
      )}

      {canManage && (
        <section className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
          <h2 className="font-bold text-foreground">ایجاد انبار جدید</h2>
          <p className="mt-1 text-xs leading-6 text-muted-foreground">
            تنها یک انبار می‌تواند پیش‌فرض باشد. انتقال موجودی بین انبارها از
            مسیر تخصیص آماده‌سازی سفارش انجام می‌شود.
          </p>
          <div className="mt-4">
            <WarehouseForm />
          </div>
        </section>
      )}
    </div>
  )
}
