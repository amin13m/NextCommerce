import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowRight, Pencil } from "lucide-react"

import { Button } from "@/components/ui"
import { EmptyState, PageHeader } from "@/components/admin/ui"

import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import { assertModuleEnabled } from "@/app/feature/module/guard"
import { getAdminBrandDetail } from "@/app/feature/brand/admin-service"
import { formatNumber, formatPrice } from "@/lib/format"

export const dynamic = "force-dynamic"

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function BrandDetailPage({ params }: PageProps) {
  const user = await requirePermission("brands.view")
  const canUpdate = hasPermission(user, "brands.update")
  await assertModuleEnabled("brands")

  const { id } = await params
  const detail = await getAdminBrandDetail(Number(id))

  if (!detail) notFound()

  const { brand, products } = detail

  return (
    <div className="space-y-6">
      <PageHeader
        title={brand.name}
        description={brand.description ?? "جزئیات برند و محصولات متصل"}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href="/admin/brands">
                <ArrowRight size={16} />
                بازگشت
              </Link>
            </Button>
            {canUpdate && (
              <Button asChild>
                <Link href={`/admin/brands/${brand.id}/edit`}>
                  <Pencil size={16} />
                  ویرایش
                </Link>
              </Button>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm sm:grid-cols-[140px_1fr]">
        <div className="relative flex h-28 w-28 items-center justify-center overflow-hidden rounded-2xl border border-border bg-muted">
          {brand.logoUrl ? (
            <Image
              src={brand.logoUrl}
              alt={brand.name}
              fill
              unoptimized
              sizes="112px"
              className="object-contain p-2"
            />
          ) : (
            <span className="text-xs text-muted-foreground">بدون لوگو</span>
          )}
        </div>

        <div className="space-y-2 text-sm">
          <p>
            <span className="text-muted-foreground">اسلاگ: </span>
            <span dir="ltr">{brand.slug}</span>
          </p>
          <p>
            <span className="text-muted-foreground">محصولات متصل: </span>
            {formatNumber(brand.productCount)}
          </p>
          <p>
            <span className="text-muted-foreground">وضعیت: </span>
            {brand.isActive ? "فعال" : "غیرفعال"}
          </p>
          {brand.website && (
            <p>
              <span className="text-muted-foreground">وب‌سایت: </span>
              <span dir="ltr">{brand.website}</span>
            </p>
          )}
          {brand.seoTitle && (
            <p>
              <span className="text-muted-foreground">عنوان SEO: </span>
              {brand.seoTitle}
            </p>
          )}
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="border-b border-border p-5">
          <h2 className="font-bold text-foreground">محصولات متصل</h2>
        </div>

        {products.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="محصولی متصل نیست"
              description="برای اتصال، نام برند محصول را با نام این برند یکسان کنید."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-right">
              <thead>
                <tr className="bg-muted/70 text-xs text-muted-foreground">
                  <th className="px-5 py-4 font-semibold">محصول</th>
                  <th className="px-5 py-4 font-semibold">قیمت</th>
                  <th className="px-5 py-4 font-semibold">موجودی</th>
                  <th className="px-5 py-4 font-semibold">وضعیت</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id} className="border-t border-border text-xs">
                    <td className="px-5 py-4">
                      <Link
                        href={`/admin/products/${product.id}/edit`}
                        className="font-semibold text-primary hover:text-primary-hover"
                      >
                        {product.name}
                      </Link>
                    </td>
                    <td className="px-5 py-4 text-muted-foreground">
                      {formatPrice(product.price)} تومان
                    </td>
                    <td className="px-5 py-4 text-muted-foreground">
                      {formatNumber(product.stock)}
                    </td>
                    <td className="px-5 py-4 text-muted-foreground">
                      {product.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
