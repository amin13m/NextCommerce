import Link from "next/link"

import { ClipboardCheck } from "lucide-react"

import { Button, Select } from "@/components/ui"
import { EmptyState, PageHeader, Pagination } from "@/components/admin/ui"
import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import {
  getCounts,
  getStockOptions,
  getWarehouseOptions,
} from "@/app/feature/inventory/operations-service"
import {
  ConfirmCountButton,
  CountForm,
} from "@/app/feature/inventory/components/StockOperationForms"
import { formatJalaliDateTime, formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export default async function CountsPage({ searchParams }: PageProps) {
  const user = await requirePermission("inventory.view")

  const params = await searchParams
  const status = first(params.status) ?? "all"
  const page = Number(first(params.page) ?? "1")

  const [result, warehouses, options] = await Promise.all([
    getCounts({
      status,
      page: Number.isFinite(page) && page > 0 ? page : 1,
      pageSize: 20,
    }),
    getWarehouseOptions(),
    getStockOptions(),
  ])

  const canCount = hasPermission(user, "inventory.count")

  return (
    <div className="space-y-6">
      <PageHeader
        title="شمارش موجودی"
        description="ثبت شمارش فیزیکی، ثبت دلیل مغایرت و اصلاح تراکنشی موجودی انبار."
        actions={
          <Link
            href="/admin/inventory/discrepancies"
            className="rounded-xl border border-border bg-card px-3 py-2 text-xs font-bold text-foreground transition-colors hover:bg-muted"
          >
            مغایرت‌ها
          </Link>
        }
      />

      {canCount && (
        <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-bold text-foreground">
            <ClipboardCheck size={17} />
            شمارش جدید
          </h2>
          <p className="mt-1 text-xs leading-6 text-muted-foreground">
            برای هر ردیف دارای مغایرت، ثبت دلیل الزامی است. با تأیید، موجودی
            سیستم با مقدار شمارش‌شده هم‌تراز می‌شود.
          </p>
          <div className="mt-4">
            <CountForm warehouses={warehouses} options={options} />
          </div>
        </section>
      )}

      <form
        method="get"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-[1fr_auto]"
      >
        <Select name="status" defaultValue={status} aria-label="وضعیت شمارش">
          <option value="all">همه وضعیت‌ها</option>
          <option value="pending">در انتظار تأیید</option>
          <option value="confirmed">تأیید شده</option>
          <option value="cancelled">لغو شده</option>
        </Select>

        <Button type="submit" variant="outline">
          اعمال فیلتر
        </Button>
      </form>

      {result.items.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck size={24} />}
          title="سند شمارشی وجود ندارد"
          description="با ثبت شمارش جدید، مغایرت‌های موجودی را شناسایی کنید."
        />
      ) : (
        <div className="space-y-4">
          {result.items.map((count) => (
            <article
              key={count.id}
              className="rounded-2xl border border-border bg-card p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-bold text-foreground">
                      شمارش #{count.id} — {count.warehouseName}
                    </h2>
                    <span
                      className={`rounded-lg px-2 py-1 text-[10px] font-bold ${
                        count.status === "confirmed"
                          ? "bg-success-soft text-success-strong"
                          : count.status === "cancelled"
                            ? "bg-muted text-muted-foreground"
                            : "bg-warning-soft text-warning-strong"
                      }`}
                    >
                      {count.status === "confirmed"
                        ? "تأیید شده"
                        : count.status === "cancelled"
                          ? "لغو شده"
                          : "در انتظار تأیید"}
                    </span>
                  </div>

                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {formatNumber(count.lineCount)} ردیف —{" "}
                    {formatNumber(count.discrepancyCount)} مغایرت
                    {count.note ? ` — ${count.note}` : ""}
                  </p>

                  <p className="mt-1 text-[10px] text-muted-foreground">
                    ثبت: {count.createdByName ?? "—"} —{" "}
                    {count.createdAt
                      ? formatJalaliDateTime(count.createdAt)
                      : "—"}
                  </p>
                </div>

                {count.status === "pending" && canCount && (
                  <ConfirmCountButton countId={count.id} />
                )}
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[640px] text-right text-xs">
                  <thead>
                    <tr className="bg-muted/70 text-muted-foreground">
                      <th className="px-3 py-2 font-semibold">محصول</th>
                      <th className="px-3 py-2 font-semibold">تنوع</th>
                      <th className="px-3 py-2 font-semibold">سیستم</th>
                      <th className="px-3 py-2 font-semibold">شمارش</th>
                      <th className="px-3 py-2 font-semibold">اختلاف</th>
                      <th className="px-3 py-2 font-semibold">دلیل</th>
                    </tr>
                  </thead>
                  <tbody>
                    {count.lines.map((line) => (
                      <tr key={line.id} className="border-t border-border">
                        <td className="px-3 py-2 font-semibold text-foreground">
                          {line.productName}
                        </td>
                        <td className="px-3 py-2 text-muted-foreground">
                          {line.variantLabel ?? "پایه"}
                        </td>
                        <td className="px-3 py-2 text-muted-foreground">
                          {formatNumber(line.systemStock)}
                        </td>
                        <td className="px-3 py-2 font-bold text-foreground">
                          {formatNumber(line.countedStock)}
                        </td>
                        <td
                          className={`px-3 py-2 font-bold ${
                            line.delta === 0
                              ? "text-muted-foreground"
                              : line.delta > 0
                                ? "text-success-strong"
                                : "text-danger-strong"
                          }`}
                        >
                          {line.delta > 0 ? "+" : ""}
                          {formatNumber(line.delta)}
                        </td>
                        <td className="px-3 py-2 text-[10px] text-muted-foreground">
                          {line.discrepancyReason ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          ))}

          <Pagination
            page={result.page}
            pageCount={result.pageCount}
            basePath="/admin/inventory/counts"
            query={{ status }}
          />
        </div>
      )}
    </div>
  )
}
