import { History } from "lucide-react"

import { EmptyState, PageHeader } from "@/components/admin/ui"
import { requirePermission } from "@/app/feature/auth/auth"
import { getMovements } from "@/app/feature/inventory/operations-service"
import { formatJalaliDateTime, formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

const sourceLabels: Record<string, string> = {
  order: "سفارش",
  cancellation: "بازگشت سفارش",
  adjustment: "اصلاح دستی",
  receiving: "رسید کالا",
  count: "شمارش",
  variant: "تنوع",
  transfer: "انتقال بین انبار",
}

export default async function InventoryHistoryPage() {
  await requirePermission("inventory.view")

  const rows = await getMovements()

  return (
    <div className="space-y-6">
      <PageHeader
        title="تاریخچه تغییرات انبار"
        description="دفتر تغییرناپذیر همه تغییرات موجودی با انبار، علت، منبع و کارمند مسئول."
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={<History size={24} />}
          title="تغییری ثبت نشده است"
          description="پس از اولین عملیات انبار، سوابق اینجا نمایش داده می‌شود."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-right text-xs">
              <thead>
                <tr className="bg-muted/70 text-muted-foreground">
                  <th className="px-4 py-3 font-semibold">تاریخ</th>
                  <th className="px-4 py-3 font-semibold">محصول</th>
                  <th className="px-4 py-3 font-semibold">تنوع</th>
                  <th className="px-4 py-3 font-semibold">انبار</th>
                  <th className="px-4 py-3 font-semibold">قبل</th>
                  <th className="px-4 py-3 font-semibold">بعد</th>
                  <th className="px-4 py-3 font-semibold">تغییر</th>
                  <th className="px-4 py-3 font-semibold">منبع</th>
                  <th className="px-4 py-3 font-semibold">کارمند</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-t border-border">
                    <td className="px-4 py-3 text-[10px] text-muted-foreground">
                      {row.createdAt
                        ? formatJalaliDateTime(row.createdAt)
                        : "—"}
                    </td>
                    <td className="px-4 py-3 font-semibold text-foreground">
                      {row.productName}
                      <span className="mt-0.5 block font-mono text-[9px] text-muted-foreground" dir="ltr">
                        {row.productSku}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {row.variantLabel ?? "پایه"}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {row.warehouseName ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {formatNumber(row.beforeStock)}
                    </td>
                    <td className="px-4 py-3 font-bold text-foreground">
                      {formatNumber(row.afterStock)}
                    </td>
                    <td
                      className={`px-4 py-3 font-bold ${
                        row.delta > 0
                          ? "text-success-strong"
                          : row.delta < 0
                            ? "text-danger-strong"
                            : "text-muted-foreground"
                      }`}
                    >
                      {row.delta > 0 ? "+" : ""}
                      {formatNumber(row.delta)}
                    </td>
                    <td className="px-4 py-3 text-[10px] text-muted-foreground">
                      {sourceLabels[row.sourceType] ?? row.sourceType}
                      <span className="mt-0.5 block text-[9px] text-muted-foreground">
                        {row.reason}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[10px] text-muted-foreground">
                      {row.actorName ?? "سیستم"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
