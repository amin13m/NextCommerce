import { notFound } from "next/navigation"

import { getProductBySlug } from "@/app/feature/product/service"
import ProductDetails from "@/app/feature/product/components/ProductDetails"
import { getApprovedProductReviews } from "@/app/feature/review/service"

interface ProductDetailPageProps {
  params: Promise<{
    slug: string
  }>
}

export default async function ProductDetailPage({
  params,
}: ProductDetailPageProps) {
  const { slug } = await params
  const product = await getProductBySlug(slug)

  if (!product) {
    notFound()
  }

  const reviews = await getApprovedProductReviews(product.id)

  return <ProductDetails product={product} reviews={reviews} />
}
