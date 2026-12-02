import { z } from "zod"

import { ORDER_STATUSES } from "./types"

export const orderListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.enum(["all", ...ORDER_STATUSES]).optional(),
  page: z.coerce.number().int().min(1).optional(),
})

export const updateOrderStatusSchema = z.object({
  orderId: z.coerce.number().int().positive(),
  status: z.enum(ORDER_STATUSES),
  note: z.string().trim().max(500).optional(),
})

export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>
