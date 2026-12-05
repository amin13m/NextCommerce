import { z } from "zod"

import { ORDER_STATUSES } from "./types"

export const orderListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.enum(["all", ...ORDER_STATUSES]).optional(),
  filter: z
    .enum([
      "all",
      "pending",
      "processing",
      "shipped",
      "delivered",
      "customer_confirmed",
      "canceled",
      "cod_awaiting_payment",
      "cod_collected",
      "online_awaiting_verification",
    ])
    .optional(),
  page: z.coerce.number().int().min(1).optional(),
})

export const updateOrderStatusSchema = z.object({
  orderId: z.coerce.number().int().positive(),
  status: z.enum(ORDER_STATUSES),
  note: z.string().trim().max(500).optional(),
})

export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>

export const customerOrderListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.enum(["all", ...ORDER_STATUSES]).optional(),
  page: z.coerce.number().int().min(1).optional(),
})

export const placeOrderSchema = z.object({
  addressId: z.coerce.number().int().positive(),
  paymentMethod: z.enum(["cod", "online"]).default("cod"),
  couponCode: z
    .string()
    .trim()
    .max(40)
    .optional()
    .transform((value) => (value ? value.toUpperCase() : undefined)),
})
