import Link from "next/link"

import { PackagePlus, Search } from "lucide-react"

import { Button, Input, Select } from "@/components/ui"
import { EmptyState, PageHeader, Pagination } from "@/components/admin/ui"
import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import {
  getReceipts,
  getStockOptions,
  getWarehouseOptions,
} from "@/app/feature/inventory/operations-service"
import {
  ConfirmReceiptButton,
  ReceiptForm,
} from "@/app/feature/inventory/components/ReceiptForm"
import { formatJalaliDateTime, formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

const statusLabels: Record<string, string> = {
  pending: "در انتظار تأیید",
  confirmed: "تأیید شده",
  cancelled: "لغو شده",
}

export default async function ReceiptsPage({ searchParams }: PageProps) {
  const user = await requirePermission("inventory.view")

  const params = await searchParams
  const status = first(params.status) ?? "all"
  const search = first(params.search) ?? ""
  const page = Number(first(params.page) ?? "1")

  const [result, warehouses, options] = await Promise.all([
    getReceipts({
      status,
      search,
      page: Number.isFinite(page) && page > 0 ? page : 1,
      pageSize: 20,
    }),
    getWarehouseOptions(),
    getStockOptions(),
  ])

  const canReceive = hasPermission(user, "inventory.receive")

  return (
    <div className="space-y-6">
      <PageHeader
        title="رسید کالا"
        description="ثبت ورود کالا به انبار و تأیید آن. موجودی فقط پس از تأیید رسید افزایش می‌یابد."
        actions={
          <Link
            href="/admin/inventory"
            className="rounded-xl border border-border bg-card px-3 py-2 text-xs font-bold text-foreground transition-colors hover:bg-muted"
          >
            موجودی
          </Link>
        }
      />

      {canReceive && (
        <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h2 className="flex items-center gap-2 font-bold text-foreground">
            <PackagePlus size={17} />
            ثبت رسید جدید
          </h2>
          <div className="mt-4">
            <ReceiptForm warehouses={warehouses} options={options} />
          </div>
        </section>
      )}

      <form
        method="get"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-[1fr_180px_auto]"
      >
        <div className="relative">
          <Search
            size={17}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            name="search"
            defaultValue={search}
            placeholder="نام محصول، SKU یا شماره رسید"
            className="pr-10"
            aria-label="جستجو"
          />
        </div>

        <Select name="status" defaultValue={status} aria-label="وضعیت">
          <option value="all">همه وضعیت‌ها</option>
          <option value="pending">در انتظار تأیید</option>
          <option value="confirmed">تأیید شده</option>
          <option value="cancelled">لغو شده</option>
        </Select>

        <Button type="submit" variant="outline">
          اعمال
        </Button>
      </form>

      {result.items.length === 0 ? (
        <EmptyState
          icon={<PackagePlus size={24} />}
          title="رسیدی ثبت نشده است"
          description="با ثبت رسید کالا، ورود موجودی به انبار را ثبت کنید."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="divide-y divide-border">
            {result.items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-foreground">
                      {item.productName}
                    </span>
                    <span
                      className={`rounded-lg px-2 py-1 text-[10px] font-bold ${
                        item.status === "confirmed"
                          ? "bg-success-soft text-success-strong"
                          : item.status === "cancelled"
                            ? "bg-muted text-muted-foreground"
                            : "bg-warning-soft text-warning-strong"
                      }`}
                    >
                      {statusLabels[item.status]}
                    </span>
                  </div>

                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {item.warehouseName} — {formatNumber(item.quantity)} عدد
                    {item.variantLabel ? ` — ${item.variantLabel}` : ""}
                  </p>

                  <p className="mt-1 text-[10px] text-muted-foreground">
                    ثبت: {item.createdByName ?? "—"} —{" "}
                    {item.createdAt
                      ? formatJalaliDateTime(item.createdAt)
                      : "—"}
                    {item.reference ? ` — مرجع: ${item.reference}` : ""}
                  </p>

                  {item.confirmedAt && (
                    <p className="mt-1 text-[10px] text-success-strong">
                      تأیید: {item.confirmedByName ?? "—"} —{" "}
                      {formatJalaliDateTime(item.confirmedAt)}
                    </p>
                  )}
                </div>

                {item.status === "pending" && canReceive && (
                  <ConfirmReceiptButton
                    receiptId={item.id}
                    productId={item.productId}
                  />
                )}
              </div>
            ))}
          </div>

          <div className="border-t border-border p-4">
            <Pagination
              page={result.page}
              pageCount={result.pageCount}
              basePath="/admin/inventory/receipts"
              query={{ status, search: search || undefined }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
