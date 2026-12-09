import { notFound } from "next/navigation"

import { getCurrentUser } from "@/app/feature/auth/auth"
import { getProductBySlug } from "@/app/feature/product/service"
import { getProductRecommendations } from "@/app/feature/recommendation/service"
import ProductDetails from "@/app/feature/product/components/ProductDetails"
import { getProductReviewContext } from "@/app/feature/review/customer-service"
import { getApprovedProductReviews } from "@/app/feature/review/service"
import { getProductQuestionSection } from "@/app/feature/question/service"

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

  const user = await getCurrentUser()

  const [reviews, reviewContext, questionSection, recommendations] =
    await Promise.all([
      getApprovedProductReviews(product.id),
      getProductReviewContext(user?.id ?? null, product.id),
      getProductQuestionSection(product.id, user?.id ?? null),
      getProductRecommendations(product.id, 12).catch(() => []),
    ])

  return (
    <ProductDetails
      product={product}
      reviews={reviews}
      reviewContext={reviewContext}
      questionSection={questionSection}
      recommendations={recommendations}
      isAuthenticated={Boolean(user)}
    />
  )
}
