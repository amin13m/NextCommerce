import Image from "next/image"
import Link from "next/link"

import {
  Package,
  Plus,
  Search,
} from "lucide-react"

import {
  Button,
  Input,
  Select,
} from "@/components/ui"

import { EmptyState, PageHeader, Pagination } from "@/components/admin/ui"
import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import ProductRowActions from "@/app/feature/product/components/ProductRowActions"

import { getAdminProducts } from "@/app/feature/product/service"
import { adminProductListQuerySchema } from "@/app/feature/product/schema"
import {
  cleanupRecommendationsAction,
  getRecommendationAdminStatus,
  processAllRecommendationsAction,
  processDirtyRecommendationsAction,
  processMissingRecommendationsAction,
  processProductRecommendationAction,
  processStaleRecommendationsAction,
} from "@/app/feature/recommendation/actions"
import type {
  AdminProductListItem,
  AdminProductStatus,
} from "@/app/feature/product/types"
import { getFinalPrice } from "@/app/feature/product/types"
import {
  formatJalali,
  formatNumber,
  formatPrice,
} from "@/lib/format"

export const dynamic = "force-dynamic"

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

const statusMeta: Record<
  AdminProductStatus,
  { label: string; className: string }
> = {
  active: {
    label: "فعال",
    className: "bg-success-soft text-success-strong",
  },
  draft: {
    label: "پیش‌نویس",
    className: "bg-warning-soft text-warning-strong",
  },
  archived: {
    label: "آرشیو",
    className: "bg-muted text-muted-foreground",
  },
}

function StockBadge({ item }: { item: AdminProductListItem }) {
  if (item.stock <= 0) {
    return (
      <span className="rounded-lg bg-danger-soft px-2.5 py-1.5 text-[10px] font-bold text-danger-strong">
        ناموجود
      </span>
    )
  }

  if (item.stock <= 10) {
    return (
      <span className="rounded-lg bg-warning-soft px-2.5 py-1.5 text-[10px] font-bold text-warning-strong">
        {formatNumber(item.stock)} عدد
      </span>
    )
  }

  return (
    <span className="rounded-lg bg-success-soft px-2.5 py-1.5 text-[10px] font-bold text-success-strong">
      {formatNumber(item.stock)} عدد
    </span>
  )
}

export default async function AdminProductsPage({
  searchParams,
}: PageProps) {
  const user = await requirePermission("products.view")
  const canCreate = hasPermission(user, "products.create")
  const canUpdate = hasPermission(user, "products.update")
  const canDelete = hasPermission(user, "products.delete")

  const params = await searchParams

  const rawSort = first(params.sortBy)
  const [sortField, sortDir] = rawSort?.includes(":")
    ? rawSort.split(":")
    : [rawSort, first(params.sortDirection)]

  const parsed = adminProductListQuerySchema.safeParse({
    search: first(params.search),
    status: first(params.status),
    stock: first(params.stock),
    sortBy: sortField,
    sortDirection: sortDir,
    page: first(params.page),
  })

  const query = parsed.success
    ? parsed.data
    : { status: "all" as const, stock: "all" as const, page: 1 }

  const result = await getAdminProducts(query)

  const search = query.search ?? ""
  const status = query.status ?? "all"

  const recommendationStatus = canUpdate
    ? await getRecommendationAdminStatus()
    : null
  const stock = query.stock ?? "all"
  const sortBy = query.sortBy ?? "createdAt"
  const sortDirection = query.sortDirection ?? "desc"

  return (
    <div className="space-y-6">
      <PageHeader
        title="محصولات"
        description={`${formatNumber(result.total)} محصول در فهرست قرار دارد.`}
        actions={
          canCreate ? (
            <Button asChild>
              <Link href="/admin/products/new">
                <Plus size={16} />
                محصول جدید
              </Link>
            </Button>
          ) : null
        }
      />

      <form
        method="get"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-2 xl:grid-cols-[1fr_180px_180px_200px_auto_auto]"
      >
        <div className="relative">
          <label htmlFor="search" className="sr-only">
            جستجوی محصول
          </label>

          <Search
            size={17}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />

          <Input
            id="search"
            name="search"
            defaultValue={search}
            placeholder="نام، SKU یا برند"
            className="pr-10"
          />
        </div>

        <div>
          <label htmlFor="status" className="sr-only">
            وضعیت
          </label>

          <Select id="status" name="status" defaultValue={status}>
            <option value="all">همه وضعیت‌ها</option>
            <option value="active">فعال</option>
            <option value="draft">پیش‌نویس</option>
            <option value="archived">آرشیو</option>
          </Select>
        </div>

        <div>
          <label htmlFor="stock" className="sr-only">
            موجودی
          </label>

          <Select id="stock" name="stock" defaultValue={stock}>
            <option value="all">همه موجودی‌ها</option>
            <option value="in">موجود</option>
            <option value="low">کم‌موجود</option>
            <option value="out">ناموجود</option>
          </Select>
        </div>

        <div>
          <label htmlFor="sortBy" className="sr-only">
            ترتیب
          </label>

          <Select
            id="sortBy"
            name="sortBy"
            defaultValue={`${sortBy}:${sortDirection}`}
          >
            <option value="createdAt:desc">جدیدترین</option>
            <option value="createdAt:asc">قدیمی‌ترین</option>
            <option value="price:desc">گران‌ترین</option>
            <option value="price:asc">ارزان‌ترین</option>
            <option value="stock:asc">کم‌ترین موجودی</option>
            <option value="name:asc">نام (الفبا)</option>
          </Select>
        </div>

        <Button type="submit" variant="outline">
          اعمال فیلتر
        </Button>

        <Button asChild variant="ghost">
          <Link href="/admin/products">پاک کردن</Link>
        </Button>
      </form>

      {canUpdate && recommendationStatus && (
        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <h2 className="mb-3 text-sm font-bold">مدیریت پیشنهادهای محصول</h2>
          <div className="mb-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
            <div className="rounded-xl bg-muted/60 p-3">
              Dirty: {recommendationStatus.dirtyCount}
            </div>
            <div className="rounded-xl bg-muted/60 p-3">
              Stale: {recommendationStatus.staleCount}
            </div>
            <div className="rounded-xl bg-muted/60 p-3">
              Missing: {recommendationStatus.missingCount}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <form action={processDirtyRecommendationsAction as any}>
              <button type="submit" className="rounded-lg border px-3 py-2 text-xs">
                پردازش Dirty
              </button>
            </form>
            <form action={processStaleRecommendationsAction as any}>
              <button type="submit" className="rounded-lg border px-3 py-2 text-xs">
                بازسازی Stale
              </button>
            </form>
            <form action={processMissingRecommendationsAction as any}>
              <button type="submit" className="rounded-lg border px-3 py-2 text-xs">
                ساخت Missing
              </button>
            </form>
            <form action={processAllRecommendationsAction as any}>
              <button type="submit" className="rounded-lg border px-3 py-2 text-xs">
                بازسازی همه
              </button>
            </form>
            <form action={cleanupRecommendationsAction as any}>
              <button type="submit" className="rounded-lg border px-3 py-2 text-xs">
                پاکسازی نامعتبر
              </button>
            </form>
          </div>

          <form action={processProductRecommendationAction as any} className="mt-3 flex gap-2">
            <input
              name="productId"
              type="number"
              placeholder="شناسه محصول"
              className="rounded-lg border px-3 py-2 text-xs"
            />
            <button type="submit" className="rounded-lg border px-3 py-2 text-xs">
              بازسازی محصول
            </button>
          </form>
        </div>
      )}

      {result.items.length === 0 ? (
        <EmptyState
          icon={<Package size={24} />}
          title="محصولی یافت نشد"
          description="با فیلترهای انتخاب‌شده محصولی وجود ندارد. فیلترها را تغییر دهید یا محصول جدید ایجاد کنید."
          action={
            canCreate ? (
              <Button asChild>
                <Link href="/admin/products/new">ایجاد محصول</Link>
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-right">
              <thead>
                <tr className="bg-muted/70 text-xs text-muted-foreground">
                  <th className="px-5 py-4 font-semibold">محصول</th>
                  <th className="px-5 py-4 font-semibold">دسته‌بندی</th>
                  <th className="px-5 py-4 font-semibold">قیمت</th>
                  <th className="px-5 py-4 font-semibold">موجودی</th>
                  <th className="px-5 py-4 font-semibold">وضعیت</th>
                  <th className="px-5 py-4 font-semibold">تاریخ</th>
                  <th className="px-5 py-4 font-semibold">عملیات</th>
                </tr>
              </thead>

              <tbody>
                {result.items.map((item) => {
                  const meta = statusMeta[item.status]

                  return (
                    <tr
                      key={item.id}
                      className="border-t border-border text-xs transition-colors hover:bg-muted/50"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted">
                            {item.imageUrl ? (
                              <Image
                                src={item.imageUrl}
                                alt={item.name}
                                width={44}
                                height={44}
                                unoptimized
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <Package
                                size={18}
                                className="text-muted-foreground"
                              />
                            )}
                          </div>

                          <div className="min-w-0">
                            <Link
                              href={`/admin/products/${item.id}/edit`}
                              className="block truncate font-semibold text-primary hover:text-primary-hover"
                            >
                              {item.name}
                            </Link>

                            <p className="mt-1 truncate text-[10px] text-muted-foreground">
                              {item.sku}
                              {item.brand ? ` — ${item.brand}` : ""}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-muted-foreground">
                        {item.categoryName ?? "—"}
                      </td>

                      <td className="px-5 py-4">
                        <p className="font-bold text-foreground">
                          {formatPrice(
                            getFinalPrice(item.price, item.discount)
                          )}
                        </p>

                        {item.discount > 0 && (
                          <p className="mt-1 text-[10px] text-muted-foreground">
                            <span className="line-through">
                              {formatPrice(item.price)}
                            </span>{" "}
                            — {formatNumber(item.discount)}٪
                          </p>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <StockBadge item={item} />
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 font-semibold ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-muted-foreground">
                        {formatJalali(item.createdAt)}
                      </td>

                      <td className="px-5 py-4">
                        <div className="space-y-2">
                          {canUpdate && (
                            <Link
                              href={`/admin/products/${item.id}/edit`}
                              className="inline-block rounded-lg text-xs font-bold text-primary hover:text-primary-hover"
                            >
                              ویرایش
                            </Link>
                          )}

                          {(canUpdate || canDelete) && (
                            <ProductRowActions
                              id={item.id}
                              name={item.name}
                              status={item.status}
                              canUpdate={canUpdate}
                              canDelete={canDelete}
                            />
                          )}
                        </div>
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
              basePath="/admin/products"
              query={{
                search: query.search,
                status: status === "all" ? undefined : status,
                stock: stock === "all" ? undefined : stock,
                sortBy: sortBy === "createdAt" ? undefined : sortBy,
                sortDirection: sortDirection === "desc" ? undefined : sortDirection,
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
