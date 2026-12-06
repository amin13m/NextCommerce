import { z } from "zod"

export const submitQuestionSchema = z.object({
  productId: z.coerce.number().int().positive(),
  question: z
    .string()
    .trim()
    .min(5, "متن پرسش باید حداقل ۵ کاراکتر باشد.")
    .max(1000, "متن پرسش نمی‌تواند بیش از ۱۰۰۰ کاراکتر باشد."),
})

export const answerQuestionSchema = z.object({
  questionId: z.coerce.number().int().positive(),
  answer: z
    .string()
    .trim()
    .min(2, "متن پاسخ باید حداقل ۲ کاراکتر باشد.")
    .max(2000, "متن پاسخ نمی‌تواند بیش از ۲۰۰۰ کاراکتر باشد."),
})

export const questionStatusSchema = z.enum([
  "pending",
  "answered",
  "closed",
])

export const questionListQuerySchema = z.object({
  status: z.enum(["all", "pending", "answered", "closed"]).optional(),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).optional(),
})

export type SubmitQuestionInput = z.infer<typeof submitQuestionSchema>
export type AnswerQuestionInput = z.infer<typeof answerQuestionSchema>
