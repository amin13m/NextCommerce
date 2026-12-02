import { z } from "zod"

export const addToCartSchema = z.object({
  productId: z.coerce.number().int().positive(),
  variantId: z
    .union([
      z.null(),
      z.literal(""),
      z.literal("null"),
      z.coerce.number().int().positive(),
    ])
    .optional()
    .transform((value) =>
      value === null || value === undefined || value === "" || value === "null"
        ? null
        : value
    ),
  quantity: z.coerce.number().int().min(1).max(99).default(1),
})

export const updateCartItemSchema = z.object({
  itemId: z.coerce.number().int().positive(),
  quantity: z.coerce.number().int().min(1).max(99),
})

export const cartItemIdSchema = z.coerce.number().int().positive()
