import { notFound } from "next/navigation"

import { requirePermission } from "@/app/feature/auth/auth"
import { getCategoriesService } from "@/app/feature/category/service"
import EditProductForm from "@/app/feature/product/components/EditProductForm"
import { getAdminProductDetail } from "@/app/feature/product/service"

export const dynamic = "force-dynamic"

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requirePermission("products.update")

  const { id } = await params
  const productId = Number(id)

  if (!Number.isInteger(productId) || productId <= 0) {
    notFound()
  }

  const [product, categories] = await Promise.all([
    getAdminProductDetail(productId),
    getCategoriesService(),
  ])

  if (!product) {
    notFound()
  }

  return (
    <EditProductForm
      product={product}
      categories={categories.map((category) => ({
        id: String(category.id),
        label: category.name,
      }))}
    />
  )
}
