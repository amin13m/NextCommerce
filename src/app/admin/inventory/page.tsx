import Link from "next/link"

import {
  AlertTriangle,
  Boxes,
  PackageX,
  Search,
} from "lucide-react"

import {
  Button,
  Input,
  Select,
} from "@/components/ui"

import { EmptyState, PageHeader, Pagination } from "@/components/admin/ui"
import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import InventoryAdjustForm from "@/app/feature/inventory/components/InventoryAdjustForm"

import {
  getInventoryList,
  getInventorySummary,
} from "@/app/feature/inventory/service"
import { getWarehouseOptions } from "@/app/feature/inventory/operations-service"
import { getInventorySettings } from "@/app/feature/settings/service"
import { inventoryListQuerySchema } from "@/app/feature/inventory/schema"
import { formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export default async function AdminInventoryPage({
  searchParams,
}: PageProps) {
  const user = await requirePermission("inventory.view")
  const canAdjust = hasPermission(user, "inventory.adjust")

  const params = await searchParams

  const parsed = inventoryListQuerySchema.safeParse({
    search: first(params.search),
    filter: first(params.filter),
    page: first(params.page),
  })

  const query = parsed.success
    ? parsed.data
    : { filter: "all" as const, page: 1 }

  const [result, summary, inventorySettings, warehouses] = await Promise.all([
    getInventoryList(query),
    getInventorySummary(),
    getInventorySettings(),
    getWarehouseOptions(),
  ])

  const search = query.search ?? ""
  const filter = query.filter ?? "all"

  const summaryCards = [
    {
      label: "کل محصولات",
      value: summary.totalProducts,
      unit: "محصول",
      icon: Boxes,
      className: "bg-primary-soft text-primary-strong",
    },
    {
      label: "کل موجودی",
      value: summary.totalUnits,
      unit: "عدد",
      icon: Boxes,
      className: "bg-success-soft text-success-strong",
    },
    {
      label: "کم‌موجود",
      value: summary.lowStock,
      unit: "محصول",
      icon: AlertTriangle,
      className: "bg-warning-soft text-warning-strong",
    },
    {
      label: "ناموجود",
      value: summary.outOfStock,
      unit: "محصول",
      icon: PackageX,
      className: "bg-danger-soft text-danger-strong",
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="موجودی انبار"
        description={`پایش موجودی محصولات و ثبت تغییرات با تاریخچه کامل. آستانه کم‌موجودی: ${formatNumber(
          inventorySettings.lowStockThreshold
        )} عدد.`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/inventory/receipts">رسید کالا</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/inventory/counts">شمارش</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/inventory/warehouses">انبارها</Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/inventory/history">تاریخچه</Link>
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card) => {
          const Icon = card.icon

          return (
            <div
              key={card.label}
              className="rounded-2xl border border-border bg-card p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">
                  {card.label}
                </span>

                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.className}`}
                >
                  <Icon size={17} />
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-baseline gap-2">
                <span className="text-2xl font-bold text-foreground">
                  {formatNumber(card.value)}
                </span>

                <span className="text-[10px] text-muted-foreground">
                  {card.unit}
                </span>
              </div>
            </div>
          )
        })}
      </div>

      <form
        method="get"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-[1fr_200px_auto_auto]"
      >
        <div className="relative">
          <label htmlFor="search" className="sr-only">
            جستجو
          </label>

          <Search
            size={17}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />

          <Input
            id="search"
            name="search"
            defaultValue={search}
            placeholder="نام یا SKU محصول"
            className="pr-10"
          />
        </div>

        <div>
          <label htmlFor="filter" className="sr-only">
            وضعیت موجودی
          </label>

          <Select id="filter" name="filter" defaultValue={filter}>
            <option value="all">همه محصولات</option>
            <option value="in">موجود</option>
            <option value="low">کم‌موجود</option>
            <option value="out">ناموجود</option>
          </Select>
        </div>

        <Button type="submit" variant="outline">
          اعمال فیلتر
        </Button>

        <Button asChild variant="ghost">
          <Link href="/admin/inventory">پاک کردن</Link>
        </Button>
      </form>

      {result.items.length === 0 ? (
        <EmptyState
          icon={<Boxes size={24} />}
          title="محصولی یافت نشد"
          description="با فیلترهای انتخاب‌شده محصولی وجود ندارد."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-right">
              <thead>
                <tr className="bg-muted/70 text-xs text-muted-foreground">
                  <th className="px-5 py-4 font-semibold">محصول</th>
                  <th className="px-5 py-4 font-semibold">SKU</th>
                  <th className="px-5 py-4 font-semibold">موجودی</th>
                  <th className="px-5 py-4 font-semibold">تنظیم موجودی</th>
                  <th className="px-5 py-4 font-semibold">تاریخچه</th>
                </tr>
              </thead>

              <tbody>
                {result.items.map((item) => {
                  const out = item.stock <= 0
                  const low =
                    item.stock > 0 &&
                    item.stock <= inventorySettings.lowStockThreshold

                  return (
                    <tr
                      key={item.id}
                      className="border-t border-border text-xs transition-colors hover:bg-muted/50"
                    >
                      <td className="px-5 py-4">
                        <Link
                          href={`/admin/products/${item.id}/edit`}
                          className="font-semibold text-primary hover:text-primary-hover"
                        >
                          {item.name}
                        </Link>
                      </td>

                      <td className="px-5 py-4 font-mono text-[10px] text-muted-foreground">
                        {item.sku}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`rounded-lg px-2.5 py-1.5 font-bold ${
                            out
                              ? "bg-danger-soft text-danger-strong"
                              : low
                                ? "bg-warning-soft text-warning-strong"
                                : "bg-success-soft text-success-strong"
                          }`}
                        >
                          {out
                            ? "ناموجود"
                            : `${formatNumber(item.stock)} عدد`}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        {canAdjust && (
                          <InventoryAdjustForm
                            productId={item.id}
                            currentStock={item.stock}
                            warehouses={warehouses}
                          />
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <Link
                          href={`/admin/inventory/${item.id}`}
                          className="text-xs font-bold text-primary hover:text-primary-hover"
                        >
                          مشاهده
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="border-t border-border p-4">
            <Pagination
              page={result.page}
              pageCount={result.pageCount}
              basePath="/admin/inventory"
              query={{
                search: query.search,
                filter: filter === "all" ? undefined : filter,
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
