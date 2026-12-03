import { z } from "zod"

import { PAYMENT_SCENARIOS, PAYMENT_STATUSES } from "./types"

export const paymentReferenceSchema = z
  .string()
  .trim()
  .min(8)
  .max(120)
  .regex(/^mock_[a-f0-9]+$/i, "شناسه پرداخت معتبر نیست.")

export const mockScenarioSchema = z.object({
  reference: paymentReferenceSchema,
  scenario: z.enum(
    PAYMENT_SCENARIOS.map((item) => item.value) as [
      "success",
      "insufficient_balance",
      "rejected",
      "canceled",
      "expired",
      "provider_error",
    ]
  ),
})

export const callbackQuerySchema = z.object({
  ref: paymentReferenceSchema,
})

export const adminPaymentQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.enum(["all", ...PAYMENT_STATUSES]).optional(),
  provider: z.string().trim().max(50).optional(),
  page: z.coerce.number().int().min(1).optional(),
})

export type MockScenarioInput = z.infer<typeof mockScenarioSchema>
export type AdminPaymentQueryInput = z.infer<typeof adminPaymentQuerySchema>
