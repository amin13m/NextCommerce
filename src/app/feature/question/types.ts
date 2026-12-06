export type QuestionStatus = "pending" | "answered" | "closed"

export interface QuestionListQuery {
  status?: QuestionStatus | "all"
  search?: string
  page?: number
}

export interface ProductQuestionDisplay {
  id: number
  question: string
  answer: string | null
  status: QuestionStatus
  userName: string
  createdAt: Date | null
  answeredAt: Date | null
}

export interface CustomerQuestionItem {
  id: number
  productId: number
  productName: string
  productSlug: string
  question: string
  answer: string | null
  status: QuestionStatus
  createdAt: Date | null
  answeredAt: Date | null
}

export interface AdminQuestionListItem {
  id: number
  question: string
  answer: string | null
  status: QuestionStatus
  productId: number
  productName: string
  productSlug: string
  userId: number
  userName: string
  userEmail: string
  answeredByName: string | null
  answeredAt: Date | null
  createdAt: Date | null
  updatedAt: Date | null
}

export interface AdminQuestionListResult {
  items: AdminQuestionListItem[]
  total: number
  page: number
  pageSize: number
  pageCount: number
  pendingCount: number
  answeredCount: number
}

export interface QuestionAnswerHistoryItem {
  id: number
  questionId: number
  answer: string
  answeredByName: string | null
  createdAt: Date | null
}

export interface ProductQuestionSection {
  questions: ProductQuestionDisplay[]
  customerQuestions: CustomerQuestionItem[]
}

export type QuestionMutationResult =
  | { success: true; message: string }
  | { success: false; message: string }
