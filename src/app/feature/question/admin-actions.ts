"use server"

import { revalidatePath } from "next/cache"

import { requirePermission } from "@/app/feature/auth/auth"

import {
  answerProductQuestion,
  updateQuestionStatus,
} from "./service"
import type { QuestionMutationResult, QuestionStatus } from "./types"

function revalidateQuestionSurfaces() {
  revalidatePath("/admin/questions")
  revalidatePath("/products/[slug]", "page")
  revalidatePath("/questions")
}

export async function answerQuestionAction(input: {
  questionId: number
  answer: string
}): Promise<QuestionMutationResult> {
  const admin = await requirePermission("questions.manage")
  const result = await answerProductQuestion(admin.id, input)

  if (result.success) {
    revalidateQuestionSurfaces()
  }

  return result
}

export async function updateQuestionStatusAction(
  questionId: number,
  status: QuestionStatus
): Promise<QuestionMutationResult> {
  const admin = await requirePermission("questions.manage")
  const result = await updateQuestionStatus(admin.id, questionId, status)

  if (result.success) {
    revalidateQuestionSurfaces()
  }

  return result
}
