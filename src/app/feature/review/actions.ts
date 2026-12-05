"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import {
  deleteReviewService,
  moderateReviewService,
} from "./service"
import type { ReviewMutationResult, ReviewStatus } from "./types"

function revalidateReview(productId?: number) {
  revalidatePath("/admin/reviews")
  revalidatePath("/admin")
  revalidatePath("/products")

  if (productId) {
    revalidatePath("/products/[slug]", "page")
  }
}

export async function moderateReviewAction(
  id: number,
  status: ReviewStatus,
  moderationNote: string | null
): Promise<ReviewMutationResult> {
  const admin = await requirePermission("reviews.update")
  const result = await moderateReviewService(
    id,
    status,
    moderationNote,
    admin.id
  )

  if (result.success) {
    revalidateReview()
  }

  return result
}

export async function deleteReviewAction(
  id: number
): Promise<ReviewMutationResult> {
  const admin = await requirePermission("reviews.delete")
  const result = await deleteReviewService(id, admin.id)

  if (result.success) {
    revalidateReview()
  }

  return result
}
