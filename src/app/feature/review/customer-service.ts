import {
  getCustomerReviewRepository,
  getReviewEligibilityRepository,
  submitCustomerReviewRepository,
} from "./customer-repository"
import { submitReviewSchema } from "./schema"
import type {
  ProductReviewContext,
  ReviewMutationResult,
} from "./types"

/**
 * Loads the customer's review and eligibility for a product. Unauthenticated
 * visitors receive an explicit not-authenticated state so the UI can prompt for
 * login instead of showing a review form.
 */
export async function getProductReviewContext(
  userId: number | null,
  productId: number
): Promise<ProductReviewContext> {
  if (!userId) {
    return {
      review: null,
      eligibility: {
        eligible: false,
        reason: "not_authenticated",
        orderItemId: null,
      },
    }
  }

  const [review, eligibility] = await Promise.all([
    getCustomerReviewRepository(userId, productId),
    getReviewEligibilityRepository(userId, productId),
  ])

  return { review, eligibility }
}

export async function submitProductReview(
  userId: number,
  input: { productId: number; rating: number; comment?: string | null }
): Promise<ReviewMutationResult> {
  const parsed = submitReviewSchema.safeParse(input)

  if (!parsed.success) {
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ??
        "اطلاعات نظر ارسال‌شده معتبر نیست.",
    }
  }

  const comment = parsed.data.comment?.trim() || null

  return submitCustomerReviewRepository(
    userId,
    parsed.data.productId,
    parsed.data.rating,
    comment
  )
}
