import {
  answerQuestionRepository,
  createQuestionRepository,
  getAdminQuestionsRepository,
  getCustomerProductQuestionsRepository,
  getCustomerQuestionsRepository,
  getProductQuestionsRepository,
  getQuestionAnswerHistoryForIdsRepository,
  getQuestionAnswerHistoryRepository,
  updateQuestionStatusRepository,
} from "./repository"
import {
  answerQuestionSchema,
  questionStatusSchema,
  submitQuestionSchema,
} from "./schema"
import type {
  AdminQuestionListResult,
  CustomerQuestionItem,
  ProductQuestionSection,
  QuestionAnswerHistoryItem,
  QuestionListQuery,
  QuestionMutationResult,
  QuestionStatus,
} from "./types"

export async function getProductQuestionSection(
  productId: number,
  userId: number | null
): Promise<ProductQuestionSection> {
  const [questions, customerQuestions] = await Promise.all([
    getProductQuestionsRepository(productId),
    userId
      ? getCustomerProductQuestionsRepository(userId, productId)
      : Promise.resolve([] as CustomerQuestionItem[]),
  ])

  return { questions, customerQuestions }
}

export async function submitProductQuestion(
  userId: number,
  input: { productId: number; question: string }
): Promise<QuestionMutationResult> {
  const parsed = submitQuestionSchema.safeParse(input)

  if (!parsed.success) {
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ?? "اطلاعات پرسش ارسال‌شده معتبر نیست.",
    }
  }

  return createQuestionRepository(
    userId,
    parsed.data.productId,
    parsed.data.question
  )
}

export async function getCustomerQuestions(
  userId: number
): Promise<CustomerQuestionItem[]> {
  return getCustomerQuestionsRepository(userId)
}

export async function getAdminQuestions(
  query: QuestionListQuery
): Promise<AdminQuestionListResult> {
  return getAdminQuestionsRepository(query)
}

export async function getQuestionAnswerHistory(
  questionId: number
): Promise<QuestionAnswerHistoryItem[]> {
  if (!Number.isInteger(questionId) || questionId <= 0) {
    return []
  }

  return getQuestionAnswerHistoryRepository(questionId)
}

export async function getQuestionAnswerHistoryMap(
  questionIds: number[]
): Promise<Map<number, QuestionAnswerHistoryItem[]>> {
  const rows = await getQuestionAnswerHistoryForIdsRepository(questionIds)
  const map = new Map<number, QuestionAnswerHistoryItem[]>()

  for (const row of rows) {
    const list = map.get(row.questionId) ?? []
    list.push(row)
    map.set(row.questionId, list)
  }

  return map
}

export async function answerProductQuestion(
  adminId: number,
  input: { questionId: number; answer: string }
): Promise<QuestionMutationResult> {
  const parsed = answerQuestionSchema.safeParse(input)

  if (!parsed.success) {
    return {
      success: false,
      message:
        parsed.error.issues[0]?.message ?? "اطلاعات پاسخ ارسال‌شده معتبر نیست.",
    }
  }

  return answerQuestionRepository(
    parsed.data.questionId,
    adminId,
    parsed.data.answer
  )
}

export async function updateQuestionStatus(
  adminId: number,
  questionId: number,
  status: QuestionStatus
): Promise<QuestionMutationResult> {
  const parsedStatus = questionStatusSchema.safeParse(status)

  if (!parsedStatus.success) {
    return { success: false, message: "وضعیت انتخاب‌شده معتبر نیست." }
  }

  if (!Number.isInteger(questionId) || questionId <= 0) {
    return { success: false, message: "شناسه پرسش معتبر نیست." }
  }

  return updateQuestionStatusRepository(
    questionId,
    adminId,
    parsedStatus.data
  )
}
