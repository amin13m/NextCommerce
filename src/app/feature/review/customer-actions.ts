"use server"

import { revalidatePath } from "next/cache"

import { requireUser } from "@/app/feature/auth/auth"

import { submitProductReview } from "./customer-service"
import type { ReviewMutationResult } from "./types"

export async function submitProductReviewAction(
  input: { productId: number; rating: number; comment?: string | null }
): Promise<ReviewMutationResult> {
  const user = await requireUser()

  const result = await submitProductReview(user.id, input)

  if (result.success) {
    revalidatePath("/products")
    revalidatePath("/products/[slug]", "page")
    revalidatePath("/dashboard")
  }

  return result
}
