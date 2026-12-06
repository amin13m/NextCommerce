import { z } from "zod"

export const submitReviewSchema = z.object({
  productId: z.coerce.number().int().positive(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z
    .string()
    .trim()
    .max(1500, "متن نظر نمی‌تواند بیش از ۱۵۰۰ کاراکتر باشد.")
    .optional()
    .or(z.literal("")),
})

export type SubmitReviewInput = z.infer<typeof submitReviewSchema>
