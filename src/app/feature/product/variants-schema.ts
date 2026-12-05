import { z } from "zod"

export const variantInputSchema = z.object({
  productId: z.coerce.number().int().positive(),
  variantId: z.coerce.number().int().positive().optional(),
  sku: z
    .string()
    .trim()
    .min(1, "SKU تنوع الزامی است.")
    .max(80)
    .regex(/^[A-Za-z0-9._-]+$/, "SKU فقط شامل حروف، عدد، نقطه، خط تیره و زیرخط است."),
  color: z.string().trim().max(60).optional(),
  size: z.string().trim().max(60).optional(),
  price: z
    .preprocess(
      (value) => (value === "" || value === null ? undefined : value),
      z.coerce.number().int().min(0).max(10_000_000_000).optional()
    )
    .optional(),
  stock: z.coerce.number().int().min(0).max(1_000_000).optional(),
  imageUrl: z
    .string()
    .trim()
    .max(1000)
    .refine(
      (value) =>
        !value || value.startsWith("/") || /^https?:\/\//i.test(value),
      "آدرس تصویر باید با / یا http(s):// شروع شود."
    )
    .optional(),
  isActive: z.coerce.boolean().optional(),
})

export const variantActiveSchema = z.object({
  productId: z.coerce.number().int().positive(),
  variantId: z.coerce.number().int().positive(),
  isActive: z.coerce.boolean(),
})

export const variantStockSchema = z.object({
  productId: z.coerce.number().int().positive(),
  variantId: z.coerce.number().int().positive(),
  mode: z.enum(["set", "increment", "decrement"]),
  quantity: z.coerce.number().int().min(0).max(1_000_000),
  reason: z.string().trim().max(200).optional(),
})
