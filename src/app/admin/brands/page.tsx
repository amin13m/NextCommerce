import Link from "next/link"

import {
  Award,
  Search,
} from "lucide-react"

import {
  Button,
  Input,
} from "@/components/ui"

import { EmptyState, PageHeader } from "@/components/admin/ui"
import BrandRowActions from "@/app/feature/brand/components/BrandRowActions"

import { getBrands } from "@/app/feature/brand/service"
import { formatNumber } from "@/lib/format"

export const dynamic = "force-dynamic"

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export default async function AdminBrandsPage({
  searchParams,
}: PageProps) {
  const params = await searchParams
  const search = first(params.search)?.trim() ?? ""

  const result = await getBrands(search || undefined)

  return (
    <div className="space-y-6">
      <PageHeader
        title="برندها"
        description={`${formatNumber(result.totalBrands)} برند — ${formatNumber(
          result.brandedProducts
        )} محصول برنددار`}
      />

      <div className="rounded-2xl border border-warning/25 bg-warning-soft p-4 text-xs leading-6 text-warning-strong">
        برند در این پروژه یک جدول مستقل نیست و به‌صورت فیلد متنی روی محصول
        نگهداری می‌شود؛ بنابراین نام برندها از محصولات استخراج می‌شود. لوگو و
        رسانه اختصاصی برند در مدل داده فعلی وجود ندارد.
      </div>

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
            placeholder="نام برند"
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
          description={
            search
              ? "برندی با این نام وجود ندارد."
              : "هیچ محصولی برند ثبت‌شده ندارد. برند را از فرم ویرایش محصول وارد کنید."
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-right">
              <thead>
                <tr className="bg-muted/70 text-xs text-muted-foreground">
                  <th className="px-5 py-4 font-semibold">برند</th>
                  <th className="px-5 py-4 font-semibold">اسلاگ</th>
                  <th className="px-5 py-4 font-semibold">محصولات</th>
                  <th className="px-5 py-4 font-semibold">فعال</th>
                  <th className="px-5 py-4 font-semibold">موجودی کل</th>
                  <th className="px-5 py-4 font-semibold">عملیات</th>
                </tr>
              </thead>

              <tbody>
                {result.items.map((brand) => (
                  <tr
                    key={brand.name}
                    className="border-t border-border text-xs transition-colors hover:bg-muted/50"
                  >
                    <td className="px-5 py-4 font-semibold text-foreground">
                      <Link
                        href={`/admin/products?search=${encodeURIComponent(
                          brand.name
                        )}`}
                        className="text-primary hover:text-primary-hover"
                      >
                        {brand.name}
                      </Link>
                    </td>

                    <td className="px-5 py-4 font-mono text-[10px] text-muted-foreground">
                      {brand.slug || "—"}
                    </td>

                    <td className="px-5 py-4 text-foreground">
                      {formatNumber(brand.productCount)}
                    </td>

                    <td className="px-5 py-4 text-foreground">
                      {formatNumber(brand.activeCount)}
                    </td>

                    <td className="px-5 py-4 text-muted-foreground">
                      {formatNumber(brand.totalStock)}
                    </td>

                    <td className="px-5 py-4">
                      <BrandRowActions
                        name={brand.name}
                        productCount={brand.productCount}
                      />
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
