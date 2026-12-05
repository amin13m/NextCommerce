import { AlertTriangle } from "lucide-react"

import { EmptyState, PageHeader } from "@/components/admin/ui"
import { requirePermission } from "@/app/feature/auth/auth"
import { getDiscrepancies } from "@/app/feature/inventory/operations-service"
import { formatJalaliDateTime, formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

export default async function DiscrepanciesPage() {
  await requirePermission("inventory.view")

  const rows = await getDiscrepancies()

  return (
    <div className="space-y-6">
      <PageHeader
        title="مغایرت‌های موجودی"
        description="ردیف‌هایی که موجودی شمارش‌شده با موجودی سیستم تفاوت دارند، همراه با دلیل ثبت‌شده."
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={<AlertTriangle size={24} />}
          title="مغایرتی ثبت نشده است"
          description="در شمارش‌های تأییدشده اختلافی بین سیستم و شمارش فیزیکی وجود ندارد."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-right text-xs">
              <thead>
                <tr className="bg-muted/70 text-muted-foreground">
                  <th className="px-4 py-3 font-semibold">انبار</th>
                  <th className="px-4 py-3 font-semibold">محصول</th>
                  <th className="px-4 py-3 font-semibold">تنوع</th>
                  <th className="px-4 py-3 font-semibold">سیستم</th>
                  <th className="px-4 py-3 font-semibold">شمارش</th>
                  <th className="px-4 py-3 font-semibold">اختلاف</th>
                  <th className="px-4 py-3 font-semibold">دلیل</th>
                  <th className="px-4 py-3 font-semibold">تاریخ</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-t border-border">
                    <td className="px-4 py-3 text-muted-foreground">
                      {row.warehouseName}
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
                      {formatNumber(row.systemStock)}
                    </td>
                    <td className="px-4 py-3 font-bold text-foreground">
                      {formatNumber(row.countedStock)}
                    </td>
                    <td
                      className={`px-4 py-3 font-bold ${
                        row.delta > 0 ? "text-success-strong" : "text-danger-strong"
                      }`}
                    >
                      {row.delta > 0 ? "+" : ""}
                      {formatNumber(row.delta)}
                    </td>
                    <td className="px-4 py-3 text-[10px] text-muted-foreground">
                      {row.discrepancyReason ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-[10px] text-muted-foreground">
                      {row.createdAt
                        ? formatJalaliDateTime(row.createdAt)
                        : "—"}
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
