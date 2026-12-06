"use server"

import { revalidatePath } from "next/cache"

import { requireUser } from "@/app/feature/auth/auth"

import { submitProductQuestion } from "./service"
import type { QuestionMutationResult } from "./types"

export async function submitProductQuestionAction(input: {
  productId: number
  question: string
}): Promise<QuestionMutationResult> {
  const user = await requireUser()

  const result = await submitProductQuestion(user.id, input)

  if (result.success) {
    revalidatePath("/products/[slug]", "page")
    revalidatePath("/questions")
    revalidatePath("/dashboard")
  }

  return result
}
