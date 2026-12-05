import { z } from "zod"

export const inventoryListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  filter: z.enum(["all", "in", "low", "out"]).optional(),
  page: z.coerce.number().int().min(1).optional(),
})

export const adjustStockSchema = z.object({
  productId: z.coerce.number().int().positive(),
  variantId: z
    .preprocess(
      (value) => (value === "" || value === null ? undefined : value),
      z.coerce.number().int().positive().optional()
    )
    .optional(),
  warehouseId: z
    .preprocess(
      (value) => (value === "" || value === null ? undefined : value),
      z.coerce.number().int().positive().optional()
    )
    .optional(),
  mode: z.enum(["set", "increment", "decrement"]),
  quantity: z.coerce.number().int().min(0).max(1_000_000),
  reason: z.string().trim().max(200).optional(),
})

export type AdjustStockParsed = z.infer<typeof adjustStockSchema>
