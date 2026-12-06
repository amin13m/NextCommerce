import Image from "next/image"
import Link from "next/link"

import { Award, Plus, Search } from "lucide-react"

import { Button, Input } from "@/components/ui"
import { EmptyState, PageHeader, Pagination } from "@/components/admin/ui"

import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import { assertModuleEnabled } from "@/app/feature/module/guard"
import BrandAdminRowActions from "@/app/feature/brand/components/BrandAdminRowActions"
import { getAdminBrands } from "@/app/feature/brand/admin-service"
import { formatJalali, formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export default async function AdminBrandsPage({ searchParams }: PageProps) {
  const user = await requirePermission("brands.view")
  const canCreate = hasPermission(user, "brands.create")
  const canUpdate = hasPermission(user, "brands.update")
  const canDelete = hasPermission(user, "brands.delete")
  await assertModuleEnabled("brands")

  const params = await searchParams
  const search = first(params.search)?.trim() ?? ""
  const page = Number(first(params.page) ?? 1)

  const result = await getAdminBrands(
    search || undefined,
    Number.isFinite(page) && page > 0 ? page : 1
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="برندها"
        description={`${formatNumber(result.total)} برند ثبت شده است.`}
        actions={
          canCreate ? (
            <Button asChild>
              <Link href="/admin/brands/new">
                <Plus size={16} />
                برند جدید
              </Link>
            </Button>
          ) : null
        }
      />

      <form
        method="get"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-[1fr_auto_auto]"
      >
        <div className="relative">
          <label htmlFor="search" className="sr-only">
            جستجوی برند
          </label>
          <Search
            size={17}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="search"
            name="search"
            defaultValue={search}
            placeholder="نام یا اسلاگ برند"
            className="pr-10"
          />
        </div>

        <Button type="submit" variant="outline">
          جستجو
        </Button>

        <Button asChild variant="ghost">
          <Link href="/admin/brands">پاک کردن</Link>
        </Button>
      </form>

      {result.items.length === 0 ? (
        <EmptyState
          icon={<Award size={24} />}
          title="برندی یافت نشد"
          description="یک برند جدید ایجاد کنید و سپس محصولات را به آن متصل کنید."
          action={
            canCreate ? (
              <Button asChild>
                <Link href="/admin/brands/new">ایجاد برند</Link>
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-right">
              <thead>
                <tr className="bg-muted/70 text-xs text-muted-foreground">
                  <th className="px-5 py-4 font-semibold">برند</th>
                  <th className="px-5 py-4 font-semibold">اسلاگ</th>
                  <th className="px-5 py-4 font-semibold">محصولات</th>
                  <th className="px-5 py-4 font-semibold">وضعیت</th>
                  <th className="px-5 py-4 font-semibold">تاریخ</th>
                  <th className="px-5 py-4 font-semibold">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((brand) => (
                  <tr
                    key={brand.id}
                    className="border-t border-border text-xs transition-colors hover:bg-muted/50"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted">
                          {brand.logoUrl ? (
                            <Image
                              src={brand.logoUrl}
                              alt={brand.name}
                              fill
                              unoptimized
                              sizes="40px"
                              className="object-contain p-1"
                            />
                          ) : (
                            <Award size={18} className="text-muted-foreground" />
                          )}
                        </div>

                        <Link
                          href={`/admin/brands/${brand.id}`}
                          className="font-semibold text-primary hover:text-primary-hover"
                        >
                          {brand.name}
                        </Link>
                      </div>
                    </td>

                    <td className="px-5 py-4 text-muted-foreground" dir="ltr">
                      {brand.slug}
                    </td>

                    <td className="px-5 py-4 text-foreground">
                      {formatNumber(brand.productCount)}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-lg px-2.5 py-1.5 font-semibold ${
                          brand.isActive
                            ? "bg-success-soft text-success-strong"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {brand.isActive ? "فعال" : "غیرفعال"}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-muted-foreground">
                      {formatJalali(brand.createdAt)}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex flex-wrap items-center gap-1">
                        <Link
                          href={`/admin/brands/${brand.id}`}
                          className="rounded-lg px-2 py-1 font-bold text-primary hover:text-primary-hover"
                        >
                          جزئیات
                        </Link>
                        {canUpdate && (
                          <Link
                            href={`/admin/brands/${brand.id}/edit`}
                            className="rounded-lg px-2 py-1 font-bold text-foreground hover:bg-muted"
                          >
                            ویرایش
                          </Link>
                        )}
                        {(canUpdate || canDelete) && (
                          <BrandAdminRowActions
                            id={brand.id}
                            name={brand.name}
                            isActive={brand.isActive}
                            productCount={brand.productCount}
                            canUpdate={canUpdate}
                            canDelete={canDelete}
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border-t border-border p-4">
            <Pagination
              page={result.page}
              pageCount={result.pageCount}
              basePath="/admin/brands"
              query={{ search: search || undefined }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
