import Link from "next/link"
import { notFound } from "next/navigation"

import { ArrowRight } from "lucide-react"

import { PageHeader } from "@/components/admin/ui"
import { hasPermission, requirePermission } from "@/app/feature/auth/auth"
import { getAdminProductDetail } from "@/app/feature/product/service"
import { getProductVariants } from "@/app/feature/product/variants-service"
import { VariantManager } from "@/app/feature/product/components/VariantsManager"

export const dynamic = "force-dynamic"

export default async function ProductVariantsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const user = await requirePermission("products.update")

  /* Stock changes need an inventory permission on top of products.update. */
  const canManageStock =
    hasPermission(user, "inventory.adjust") ||
    hasPermission(user, "inventory.receive")

  const { id } = await params
  const productId = Number(id)

  if (!Number.isInteger(productId) || productId <= 0) notFound()

  const [product, variants] = await Promise.all([
    getAdminProductDetail(productId),
    getProductVariants(productId),
  ])

  if (!product) notFound()

  return (
    <div className="space-y-6">
      <PageHeader
        title={`تنوع‌های ${product.name}`}
        description={`مدیریت SKU، قیمت، رنگ، سایز، تصویر و موجودی تنوع‌ها. SKU محصول: ${product.sku}`}
        actions={
          <Link
            href={`/admin/products/${product.id}/edit`}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs font-bold text-foreground transition-colors hover:bg-muted"
          >
            <ArrowRight size={15} />
            ویرایش محصول
          </Link>
        }
      />

      <VariantManager
        productId={product.id}
        productSku={product.sku}
        canManageStock={canManageStock}
        variants={variants.map((variant) => ({
          id: variant.id,
          productId: variant.productId ?? product.id,
          sku: variant.sku,
          color: variant.color,
          size: variant.size,
          price: variant.price,
          stock: variant.stock,
          isActive: variant.isActive,
          imageUrl: variant.imageUrl,
          variantLabel: variant.variantLabel,
        }))}
      />
    </div>
  )
}
